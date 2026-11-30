[CmdletBinding()]
param()
Set-StrictMode -Version 2.0
$ErrorActionPreference = 'Stop'
$pluginRoot = Split-Path -Parent $PSScriptRoot
$skillRoot = Join-Path $pluginRoot 'skills\language-docs'
$recordPath = Join-Path $pluginRoot 'assets\language-docs-consolidation.json'
function Assert-True { param([bool]$Condition, [string]$Message) if (-not $Condition) { throw $Message } }
# Text is hashed with LF line endings so the record holds on any checkout; binary files are hashed as they are.
function Get-Hash {
    param([string]$Path)
    $bytes = [IO.File]::ReadAllBytes($Path)
    if ([IO.Path]::GetExtension($Path) -in @('.md', '.svg', '.json', '.yaml')) {
        $bytes = [Text.Encoding]::UTF8.GetBytes(([Text.Encoding]::UTF8.GetString($bytes)).Replace("`r`n", "`n"))
    }
    $sha = [Security.Cryptography.SHA256]::Create()
    try { -join ($sha.ComputeHash($bytes) | ForEach-Object { $_.ToString('x2') }) } finally { $sha.Dispose() }
}

Assert-True -Condition (Test-Path -LiteralPath $recordPath -PathType Leaf) -Message 'The language-docs consolidation record is missing.'
Assert-True -Condition (Test-Path -LiteralPath (Join-Path $skillRoot 'SKILL.md') -PathType Leaf) -Message 'The language-docs skill is missing.'
$record = Get-Content -LiteralPath $recordPath -Raw | ConvertFrom-Json
$skill = Get-Content -LiteralPath (Join-Path $skillRoot 'SKILL.md') -Raw
$catalog = Get-Content -LiteralPath (Join-Path $pluginRoot 'assets\language-documentation-catalog.json') -Raw | ConvertFrom-Json
Assert-True -Condition (@($record.languages).Count -eq 13) -Message 'The consolidation record must cover the 13 merged language skills.'

foreach ($entry in $record.languages) {
    $language = [string]$entry.language
    # Every former skill is gone and nothing else is lost: its scope, trigger, notes and icon live on in language-docs.
    Assert-True -Condition (-not (Test-Path -LiteralPath (Join-Path $pluginRoot "skills\$($entry.formerSkill)"))) -Message "Former skill still present: $($entry.formerSkill)."
    Assert-True -Condition ($skill.Contains("| ``$language`` |")) -Message "language-docs has no row for $language."
    Assert-True -Condition ($skill.Contains([string]$entry.scope)) -Message "language-docs lost the $language scope."
    Assert-True -Condition ($skill.Contains([string]$entry.defaultPrompt)) -Message "language-docs lost the $language default prompt."
    Assert-True -Condition ((Get-Hash -Path (Join-Path $skillRoot $entry.notes)) -eq $entry.notesSha256) -Message "The $language notes changed during the move."
    Assert-True -Condition ((Get-Hash -Path (Join-Path $skillRoot $entry.icon)) -eq $entry.iconSha256) -Message "The $language icon changed during the move."
    $source = @($catalog.sources | Where-Object { $_.language -eq $language })
    Assert-True -Condition ($source.Count -eq 1 -and $source[0].skill -eq 'language-docs') -Message "The catalog entry for $language does not point to language-docs."
}
$description = ($skill -split "`n" | Where-Object { $_ -like 'description:*' } | Select-Object -First 1)
foreach ($name in @('Bash', 'Batch', 'cmd.exe', 'C#', 'CSS', 'HTML', 'JavaScript', 'JSON', 'Lua', 'Python', 'TypeScript', 'XML', 'YAML')) {
    Assert-True -Condition ($description.Contains($name)) -Message "The language-docs description does not name $name."
}
$sql = @($catalog.sources | Where-Object { $_.language -eq 'sql' })
Assert-True -Condition ($sql.Count -eq 1 -and $sql[0].skill -eq 'sql-docs') -Message 'sql-docs must keep its own catalog entry.'

# No other skill or document may still route to a removed skill name.
$removed = @($record.languages | ForEach-Object { [string]$_.formerSkill })
$documents = Get-ChildItem -LiteralPath (Join-Path $pluginRoot 'skills') -Recurse -File -Include '*.md', '*.yaml', '*.json' |
    Where-Object { $_.FullName -notlike "$skillRoot*" }
foreach ($document in $documents) {
    $text = Get-Content -LiteralPath $document.FullName -Raw
    foreach ($name in $removed) {
        Assert-True -Condition (-not ($text -match "(?<![\w-])$([regex]::Escape($name))(?![\w-])")) -Message "$($document.FullName) still names $name."
    }
}
'PowerShell Workbench language-docs contracts passed.'
