# SAA-C03 scope

Bundled from the AWS exam guide, version 1.1, published 29 Oct 2026.
Live page: `sh executions/run fetch` reads the revisions page. If that file says `GUIDE_VERSION_NEWER: yes`, the fetched text wins.

Official pages:

- https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-associate-03/solutions-architect-associate-03.html
- https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-associate-03/saa-03-revisions.html

There is no SAA-C04.

## Exam facts

- 65 questions. 50 affect the score. 15 are unscored and are not marked.
- 130 minutes. Scaled score 100–1000. Pass mark 720.
- One correct answer and three wrong answers, or two or more correct answers out of five or more.
- The exam uses short service names. Example: Amazon SNS.
- Guide 1.1 removed Amazon Elastic Transcoder from the in-scope list. Do not use it as a correct answer.

## Domains

| Task | Weight | What it tests |
|---|---|---|
| 1 Secure | 30% | Who can reach a resource, how a workload is locked down, how data is protected |
| 2 Resilient | 26% | Scale, loose coupling, survive a failure in an AZ or Region |
| 3 High-performing | 24% | Storage, compute, database, network, and data-movement speed |
| 4 Cost-optimized | 20% | Same four areas, chosen for cost |

## Tasks

Use these ids in quiz JSON.

| Id | Task | Keep the choice inside |
|---|---|---|
| 1.1 | Secure access to AWS resources | IAM, Identity Center, STS, SCP, MFA, least privilege, resource policies |
| 1.2 | Secure workloads and applications | Security groups, network ACLs, public vs private subnets, WAF, Shield, Secrets Manager, VPN, Direct Connect |
| 1.3 | Data security controls | KMS, encryption at rest, ACM and TLS, key rotation, backup, retention |
| 2.1 | Scalable and loosely coupled | ALB, SQS, SNS, EventBridge, Step Functions, API Gateway, Lambda, Fargate, ECS, EKS, stateless tiers |
| 2.2 | Highly available or fault tolerant | Multi-AZ, multi-Region, Route 53 failover, RPO, RTO, pilot light, warm standby, active-active, no single point of failure |
| 3.1 | High-performing storage | S3, EFS, EBS, FSx. Object, file, or block |
| 3.2 | High-performing compute | EC2 instance family, Auto Scaling, Lambda memory, Fargate, Batch, EMR |
| 3.3 | High-performing database | Aurora, RDS, DynamoDB, ElastiCache, read replicas, access pattern |
| 3.4 | High-performing network | CloudFront, Global Accelerator, ALB, PrivateLink, placement |
| 3.5 | Ingestion and transformation | Kinesis, Glue, DataSync, Athena, Lake Formation |
| 4.1 | Cost-optimized storage | S3 tier and lifecycle, EBS volume type, backup vs archive |
| 4.2 | Cost-optimized compute | Spot, Reserved, Savings Plans, right-size, Lambda vs EC2 vs Fargate, hibernation |
| 4.3 | Cost-optimized database | DynamoDB vs RDS vs Aurora, capacity mode, retention |
| 4.4 | Cost-optimized network | NAT gateway placement, VPC endpoints, Direct Connect vs VPN, data transfer |

## In scope (names)

Use these as correct answers when the fetched page supports the choice.

- Analytics: Athena, Data Exchange, Data Pipeline, EMR, Glue, Kinesis, Lake Formation, MSK, OpenSearch, Quick, Redshift
- Integration: AppFlow, EventBridge, MQ, SNS, SQS, Step Functions
- Cost: Budgets, Cost and Usage Report, Cost Explorer, Savings Plans
- Compute: Batch, EC2, EC2 Auto Scaling, Elastic Beanstalk, Outposts, Serverless Application Repository, VMware Cloud on AWS, Wavelength
- Containers: ECR, ECS, ECS Anywhere, EKS, EKS Anywhere, EKS Distro
- Database: Aurora, Aurora Serverless, DocumentDB, DynamoDB, ElastiCache, Keyspaces, Neptune, RDS, Redshift
- Other build tools: X-Ray, Amplify, API Gateway, Device Farm
- Machine learning, when the question is "which managed API": Comprehend, Lex, Polly, Rekognition, SageMaker AI, Textract, Transcribe, Translate
- Governance: Auto Scaling, CLI, CloudFormation, CloudTrail, CloudWatch, Compute Optimizer, Config, Control Tower, Health Dashboard, License Manager, Managed Grafana, Managed Service for Prometheus, Management Console, Organizations, Proton, Service Catalog, Systems Manager, Well-Architected Tool
- Media: Kinesis Video Streams
- Migration: Application Discovery Service, Application Migration Service, DataSync, DMS, Snow Family, Transfer Family
- Network: Client VPN, CloudFront, Direct Connect, Elastic Load Balancing, Global Accelerator, PrivateLink, Route 53, Site-to-Site VPN, Transit Gateway, VPC
- Security: Artifact, ACM, CloudHSM, Cognito, Detective, Directory Service, Firewall Manager, GuardDuty, IAM Identity Center, Inspector, KMS, Macie, Network Firewall, RAM, Secrets Manager, Security Hub, Shield, WAF, IAM
- Serverless: Fargate, Lambda
- Storage: Backup, EBS, EFS, FSx, S3, S3 Glacier, Storage Gateway

## Out of scope

Do not use these as a correct answer. Lightsail, RDS on VMware, CDK, CloudShell, CodeArtifact, CodeBuild, CodeCommit, CodeDeploy, Corretto, Fault Injection Service, SDKs, Location Service, GameLift, all IoT, Deep Learning AMIs and containers, HealthLake, Inferentia, Personalize, MXNet, PyTorch, TensorFlow, Console Mobile App, Distro for OpenTelemetry, Elemental media products, IVS, Migration Evaluator, Cloud Map, Braket, Ground Station, MWAA.

Amazon Elastic Transcoder is no longer in scope (guide 1.1).

## How a question should behave

A stem states every requirement before the ask. The correct option meets all of them. Each wrong option breaks one of them. Say which requirement in `why`.

Prefer the managed service with the least operational work when the stem says that. Prefer the lower cost when the stem says that. Do not add a requirement the stem did not state.
