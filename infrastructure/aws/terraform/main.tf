# HIMRA AI — AWS Terraform root (Phases 12–14)
#
# Default apply creates: VPC + NAT + ECR + S3 + monthly budget (if email set)
# Costly resources (RDS/Redis/ECS/alarms/secrets) are opt-in.
#
#   cd infrastructure/aws/terraform
#   terraform init
#   terraform plan -var-file=envs/staging.tfvars

terraform {
  required_version = ">= 1.5.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }

  # backend "s3" {
  #   bucket = "himra-terraform-state"
  #   key    = "himra-analyzer/staging/terraform.tfstate"
  #   region = "us-east-1"
  # }
}

provider "aws" {
  region = var.aws_region

  default_tags {
    tags = {
      Project     = "himra-analyzer"
      Environment = var.environment
      ManagedBy   = "terraform"
      Phase       = "14"
    }
  }
}

variable "aws_region" {
  type    = string
  default = "us-east-1"
}

variable "environment" {
  type    = string
  default = "staging"
}

variable "project" {
  type    = string
  default = "himra"
}

variable "create_managed_data" {
  type    = bool
  default = false
}

variable "create_ecs" {
  type    = bool
  default = false
}

variable "create_alarms" {
  type    = bool
  default = false
}

variable "create_secrets" {
  type    = bool
  default = false
}

variable "create_budget" {
  type    = bool
  default = true
}

variable "budget_limit_usd" {
  type    = number
  default = 50
}

variable "alert_email" {
  type    = string
  default = ""
}

variable "db_password" {
  type      = string
  sensitive = true
  default   = ""
}

variable "container_images" {
  type = object({
    api = string
    web = string
    ai  = string
  })
  default = {
    api = ""
    web = ""
    ai  = ""
  }
}

locals {
  name_prefix = "${var.project}-${var.environment}"
}

module "network" {
  source     = "./modules/network"
  name_prefix = local.name_prefix
  aws_region = var.aws_region
}

module "ecr" {
  source     = "./modules/ecr"
  name_prefix = local.name_prefix
}

module "data" {
  source              = "./modules/data"
  name_prefix          = local.name_prefix
  vpc_id              = module.network.vpc_id
  private_subnet_ids  = module.network.private_subnet_ids
  create_managed_data = var.create_managed_data
  db_password         = var.db_password
}

module "ecs" {
  source             = "./modules/ecs"
  name_prefix         = local.name_prefix
  vpc_id             = module.network.vpc_id
  public_subnet_ids  = module.network.public_subnet_ids
  private_subnet_ids = module.network.private_subnet_ids
  create_ecs         = var.create_ecs
  container_images   = var.container_images
}

module "observability" {
  source            = "./modules/observability"
  name_prefix        = local.name_prefix
  create_alarms     = var.create_alarms && var.create_ecs
  alert_email       = var.alert_email
  alb_arn_suffix    = coalesce(module.ecs.alb_arn_suffix, "")
  ecs_cluster_name  = coalesce(module.ecs.ecs_cluster_name, "")
  ecs_service_names = module.ecs.ecs_service_names
}

module "cost" {
  source           = "./modules/cost"
  name_prefix       = local.name_prefix
  create_budget    = var.create_budget
  budget_limit_usd = var.budget_limit_usd
  alert_email      = var.alert_email
}

module "secrets" {
  source         = "./modules/secrets"
  name_prefix     = local.name_prefix
  create_secrets = var.create_secrets
}

output "vpc_id" {
  value = module.network.vpc_id
}

output "ecr_repository_urls" {
  value = module.ecr.repository_urls
}

output "audio_bucket_name" {
  value = module.data.audio_bucket_name
}

output "database_endpoint" {
  value = module.data.database_endpoint
}

output "redis_endpoint" {
  value = module.data.redis_endpoint
}

output "alb_dns_name" {
  value = module.ecs.alb_dns_name
}

output "sns_topic_arn" {
  value = module.observability.sns_topic_arn
}

output "budget_name" {
  value = module.cost.budget_name
}

output "app_secret_arn" {
  value = module.secrets.app_secret_arn
}

output "next_steps" {
  value = <<-EOT
    Defaults: VPC + ECR + S3 + monthly budget (email optional).
    Enable data:    -var='create_managed_data=true' -var='db_password=...'
    Enable secrets: -var='create_secrets=true'
    Enable ECS:     -var='create_ecs=true' -var='container_images={api=...,web=...,ai=...}'
    Enable alarms:  -var='create_alarms=true' -var='alert_email=you@example.com' (requires ECS)
    See docs/aws-apply-runbook.md before any live apply.
  EOT
}
