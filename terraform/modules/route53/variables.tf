variable "domain_name" {
  description = "Root domain already registered/managed elsewhere (e.g. example.com)"
  type        = string
}

variable "subdomain" {
  description = "Subdomain to point at the ALB, e.g. 'dev' -> dev.example.com"
  type        = string
}

variable "alb_dns_name" {
  type = string
}

variable "alb_zone_id" {
  type = string
}

variable "create_zone" {
  description = "Whether to create a new hosted zone (false = use existing/data lookup)"
  type        = bool
  default     = false
}
