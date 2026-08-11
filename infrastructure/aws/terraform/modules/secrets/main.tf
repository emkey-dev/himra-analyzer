variable "name_prefix" {
  type = string
}

variable "create_secrets" {
  description = "Create Secrets Manager placeholders for app runtime secrets."
  type        = bool
  default     = false
}

resource "aws_secretsmanager_secret" "app" {
  count       = var.create_secrets ? 1 : 0
  name        = "${var.name_prefix}/app"
  description = "HIMRA analyzer runtime secrets (JWT, DB, Redis, S3, AI token, LLM)"

  recovery_window_in_days = 7
}

# Placeholder JSON — replace values manually or via CI before ECS starts.
resource "aws_secretsmanager_secret_version" "app" {
  count     = var.create_secrets ? 1 : 0
  secret_id = aws_secretsmanager_secret.app[0].id
  secret_string = jsonencode({
    DATABASE_URL            = "REPLACE_ME"
    REDIS_URL               = "REPLACE_ME"
    JWT_SECRET              = "REPLACE_ME_MIN_32_CHARS______________"
    INTERNAL_SERVICE_TOKEN  = "REPLACE_ME_MIN_16"
    S3_ACCESS_KEY           = ""
    S3_SECRET_KEY           = ""
    LLM_API_KEY             = ""
  })

  lifecycle {
    ignore_changes = [secret_string]
  }
}

output "app_secret_arn" {
  value = try(aws_secretsmanager_secret.app[0].arn, null)
}

output "app_secret_name" {
  value = try(aws_secretsmanager_secret.app[0].name, null)
}
