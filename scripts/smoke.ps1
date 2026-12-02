$ErrorActionPreference = "Stop"
Write-Host "Checking EduSphere local endpoints..."
Invoke-RestMethod http://localhost:4000/health
Invoke-RestMethod http://localhost:8000/health
Write-Host "Open http://localhost:3000 for the UI."
