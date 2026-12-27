# SAARTH Workforce Sandbox Policy v1

Status: pure policy evaluator only. No sandbox is created and no code is executed.

Every future worker execution must use an ephemeral isolated sandbox, disabled network, no mounted secrets, no production access, no repository writes, and explicit CPU, memory, wall-time and output ceilings. Defaults are deliberately restrictive. A policy result is not runtime enforcement; the executor must independently enforce each boundary and prove it with isolation, egress-denial, resource-exhaustion and cleanup tests.

No provider invocation, credential access, branch write, deployment or production side effect is enabled by this contract.
