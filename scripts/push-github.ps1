$ErrorActionPreference = "Stop"
Set-Location (Split-Path $PSScriptRoot -Parent)
$Expected = "madhusudhan717"
$Actual = gh api user --jq .login
if ($LASTEXITCODE -ne 0 -or $Actual.Trim() -ne $Expected) { throw "Sign in with gh auth login first; expected $Expected. Do not provide credentials in chat." }
if (!(Test-Path .git)) { git init -b main; if ($LASTEXITCODE) { throw "git init failed" } }
git status --short
git add --all
git diff --cached --stat
$confirm = Read-Host "Review staged files. Publish on public github.com/madhusudhan717/KYC-TrustHub? Type YES"
if ($confirm -ne "YES") { throw "Cancelled" }
git commit -m "KYC TrustHub academic prototype"
if ($LASTEXITCODE -ne 0) { throw "Commit failed" }
gh repo create "$Expected/KYC-TrustHub" --public --source . --remote origin --push
if ($LASTEXITCODE -ne 0) { throw "Create/push failed; inspect output. No force push attempted." }
