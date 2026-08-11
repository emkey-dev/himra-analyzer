# HIMRA AI — AWS target architecture (Phase 11 skeleton)
#
# This Terraform root is intentionally incomplete: it encodes the intended
# topology and variables so a later pass can apply for real accounts.
#
# Target topology:
#   Internet → ALB → ECS Fargate (web, api)
#                 → ECS Fargate (ai-service, private)
#   api → RDS Postgres, ElastiCache Redis, S3, AI service
#
# Usage (later):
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

  # Uncomment when a remote state bucket exists:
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

variable "container_images" {
  description = "ECR image URIs once CI pushes builds"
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

# --- Placeholders (implement modules in a follow-up) ---
# module "network" { source = "./modules/network" ... }
# module "data"    { source = "./modules/data" ... }      # RDS + Redis + S3
# module "ecr"     { source = "./modules/ecr" ... }
# module "ecs"     { source = "./modules/ecs" ... }      # web/api/ai + ALB

output "notes" {
  value = <<-EOT
    Phase 11 skeleton only.
    Next implementation steps:
    1. Create VPC + private subnets
    2. RDS Postgres 16 + ElastiCache Redis 7
    3. S3 bucket himra-audio-${var.environment}
    4. ECR repos: ${local.name_prefix}-api|web|ai
    5. ECS Fargate services behind ALB (web public, api public/private, ai private)
    6. Secrets Manager for JWT_SECRET, DATABASE_URL, INTERNAL_SERVICE_TOKEN
  EOT
}
