[CmdletBinding()]
param()
Set-StrictMode -Version 2.0
$ErrorActionPreference = 'Stop'
$pluginRoot = Split-Path -Parent $PSScriptRoot
$environment = Join-Path $pluginRoot 'scripts\Get-PowerShellWorkbenchEnvironment.ps1'
$utf8Helper = Join-Path $pluginRoot 'scripts\Private\Write-PowerShellWorkbenchUtf8NoBom.ps1'
function Assert-True { param([bool]$Condition, [string]$Message) if (-not $Condition) { throw $Message } }

# The environment report is read-only: it never changes PATH, files or processes.
$tokens = $null; $errors = $null; $null = [Management.Automation.Language.Parser]::ParseFile($environment, [ref]$tokens, [ref]$errors)
Assert-True -Condition ($errors.Count -eq 0) -Message 'Environment report has parser errors.'
$sourceText = Get-Content -LiteralPath $environment -Raw
foreach ($forbidden in @('SetEnvironmentVariable', 'setx', 'Set-Content', 'Add-Content', 'Out-File', 'Remove-Item', 'New-Item', 'Start-Process', 'Invoke-WebRequest')) {
    Assert-True -Condition ($sourceText -notmatch [regex]::Escape($forbidden)) -Message "Environment report contains forbidden operation $forbidden."
}
$pathBefore = $env:Path
$report = & $environment
Assert-True -Condition ($env:Path -ceq $pathBefore) -Message 'Environment report changed PATH.'
Assert-True -Condition ($report.SchemaVersion -eq '1.0') -Message 'Environment report schema changed.'
Assert-True -Condition ($report.PowerShellEdition -eq $PSVersionTable.PSEdition -and $report.PowerShellVersion -eq $PSVersionTable.PSVersion.ToString()) -Message 'Environment report misstated the PowerShell edition or version.'
Assert-True -Condition ($report.ProcessArchitecture -in @('x64', 'x86')) -Message 'Environment report has an unknown architecture.'
$expectedTools = @('powershell', 'pwsh', 'git', 'gh', 'node', 'npm', 'codex', 'docker', 'winget')
Assert-True -Condition ((@($report.Tools | ForEach-Object Name) -join ',') -eq ($expectedTools -join ',')) -Message 'Environment report tool list changed.'
foreach ($tool in $report.Tools) {
    if ($tool.Available) { Assert-True -Condition ([bool]$tool.Path -and $tool.Kind -ne 'Missing') -Message "$($tool.Name) is available without a path." }
    else { Assert-True -Condition ($null -eq $tool.Path -and $tool.Kind -eq 'Missing') -Message "$($tool.Name) is missing but has a path." }
}
Assert-True -Condition (@($report.Guidance).Count -eq 3) -Message 'Environment report guidance changed.'
$json = (& $environment -AsJson) | Out-String | ConvertFrom-Json
Assert-True -Condition ($json.SchemaVersion -eq '1.0' -and @($json.Tools).Count -eq $expectedTools.Count) -Message 'Environment report -AsJson is not equivalent.'

# Generated files are written as UTF-8 without a byte-order mark and round-trip exactly.
. $utf8Helper
$target = Join-Path ([IO.Path]::GetTempPath()) ('pswb-utf8-' + [guid]::NewGuid().ToString('N').Substring(0, 8) + '.txt')
try {
    $text = "Æble, øl og å`nline two"
    Write-PowerShellWorkbenchUtf8NoBom -Path $target -Content $text
    $bytes = [IO.File]::ReadAllBytes($target)
    Assert-True -Condition (-not ($bytes.Length -ge 3 -and $bytes[0] -eq 0xEF -and $bytes[1] -eq 0xBB -and $bytes[2] -eq 0xBF)) -Message 'UTF-8 helper wrote a byte-order mark.'
    Assert-True -Condition ((New-Object Text.UTF8Encoding($false, $true)).GetString($bytes) -ceq $text) -Message 'UTF-8 helper did not round-trip the content.'
} finally { if (Test-Path -LiteralPath $target) { [IO.File]::Delete($target) } }
'PowerShell Workbench environment contracts passed.'
