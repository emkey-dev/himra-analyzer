variable "name_prefix" {
  type = string
}

variable "alert_email" {
  type    = string
  default = ""
}

variable "create_alarms" {
  type    = bool
  default = false
}

variable "alb_arn_suffix" {
  type    = string
  default = ""
}

variable "ecs_cluster_name" {
  type    = string
  default = ""
}

variable "ecs_service_names" {
  type    = list(string)
  default = []
}

resource "aws_sns_topic" "alerts" {
  count = var.create_alarms ? 1 : 0
  name  = "${var.name_prefix}-alerts"
}

resource "aws_sns_topic_subscription" "email" {
  count     = var.create_alarms && var.alert_email != "" ? 1 : 0
  topic_arn = aws_sns_topic.alerts[0].arn
  protocol  = "email"
  endpoint  = var.alert_email
}

resource "aws_cloudwatch_metric_alarm" "alb_5xx" {
  count               = var.create_alarms && var.alb_arn_suffix != "" ? 1 : 0
  alarm_name          = "${var.name_prefix}-alb-5xx"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 1
  metric_name         = "HTTPCode_Target_5XX_Count"
  namespace           = "AWS/ApplicationELB"
  period              = 60
  statistic           = "Sum"
  threshold           = 5
  treat_missing_data  = "notBreaching"
  alarm_description   = "ALB target 5xx spike"
  alarm_actions       = [aws_sns_topic.alerts[0].arn]
  ok_actions          = [aws_sns_topic.alerts[0].arn]

  dimensions = {
    LoadBalancer = var.alb_arn_suffix
  }
}

resource "aws_cloudwatch_metric_alarm" "ecs_cpu" {
  for_each = var.create_alarms && var.ecs_cluster_name != "" ? toset(var.ecs_service_names) : toset([])

  alarm_name          = "${var.name_prefix}-ecs-cpu-${each.key}"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 2
  metric_name         = "CPUUtilization"
  namespace           = "AWS/ECS"
  period              = 60
  statistic           = "Average"
  threshold           = 85
  treat_missing_data  = "notBreaching"
  alarm_description   = "ECS CPU high for ${each.key}"
  alarm_actions       = [aws_sns_topic.alerts[0].arn]

  dimensions = {
    ClusterName = var.ecs_cluster_name
    ServiceName = each.key
  }
}

resource "aws_cloudwatch_metric_alarm" "ecs_memory" {
  for_each = var.create_alarms && var.ecs_cluster_name != "" ? toset(var.ecs_service_names) : toset([])

  alarm_name          = "${var.name_prefix}-ecs-mem-${each.key}"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 2
  metric_name         = "MemoryUtilization"
  namespace           = "AWS/ECS"
  period              = 60
  statistic           = "Average"
  threshold           = 85
  treat_missing_data  = "notBreaching"
  alarm_description   = "ECS memory high for ${each.key}"
  alarm_actions       = [aws_sns_topic.alerts[0].arn]

  dimensions = {
    ClusterName = var.ecs_cluster_name
    ServiceName = each.key
  }
}

output "sns_topic_arn" {
  value = try(aws_sns_topic.alerts[0].arn, null)
}
