variable "name_prefix" {
  type = string
}

locals {
  repos = ["api", "web", "ai"]
}

resource "aws_ecr_repository" "services" {
  for_each = toset(local.repos)

  name                 = "${var.name_prefix}-${each.key}"
  image_tag_mutability = "MUTABLE"

  image_scanning_configuration {
    scan_on_push = true
  }

  encryption_configuration {
    encryption_type = "AES256"
  }

  tags = {
    Name    = "${var.name_prefix}-${each.key}"
    Service = each.key
  }
}

resource "aws_ecr_lifecycle_policy" "services" {
  for_each   = aws_ecr_repository.services
  repository = each.value.name

  policy = jsonencode({
    rules = [
      {
        rulePriority = 1
        description  = "Keep last 20 images"
        selection = {
          tagStatus   = "any"
          countType   = "imageCountMoreThan"
          countNumber = 20
        }
        action = {
          type = "expire"
        }
      }
    ]
  })
}

output "repository_urls" {
  value = {
    for key, repo in aws_ecr_repository.services : key => repo.repository_url
  }
}

output "repository_arns" {
  value = {
    for key, repo in aws_ecr_repository.services : key => repo.arn
  }
}
