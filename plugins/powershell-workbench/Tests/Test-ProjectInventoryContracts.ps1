[CmdletBinding()]
param()
Set-StrictMode -Version 2.0
$ErrorActionPreference = 'Stop'
$pluginRoot = Split-Path -Parent $PSScriptRoot
$inventory = Join-Path $pluginRoot 'scripts\Get-PowerShellWorkbenchProjectInventory.ps1'
$tempRoot = Join-Path ([IO.Path]::GetTempPath()) ('pswb-inv-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
function Assert-True { param([bool]$Condition, [string]$Message) if (-not $Condition) { throw $Message } }
function New-File { param([string]$Relative, [string]$Text = 'x') $path = Join-Path $tempRoot $Relative; $null = New-Item -ItemType Directory -Force -Path (Split-Path -Parent $path); [IO.File]::WriteAllText($path, $Text) }
# Files are compared by size and write time; directories only by name, because NTFS updates a directory's
# timestamp lazily after its children were just created, which is not a write by the inventory.
function Get-TreeState {
    @(Get-ChildItem -LiteralPath $tempRoot -Recurse -Force | Sort-Object FullName | ForEach-Object {
        if ($_.PSIsContainer) { '{0}|dir' -f $_.FullName } else { '{0}|{1}|{2}' -f $_.FullName, $_.Length, $_.LastWriteTimeUtc.Ticks }
    }) -join "`n"
}

$tokens = $null; $errors = $null; $null = [Management.Automation.Language.Parser]::ParseFile($inventory, [ref]$tokens, [ref]$errors)
Assert-True -Condition ($errors.Count -eq 0) -Message 'Project inventory has parser errors.'
$sourceText = Get-Content -LiteralPath $inventory -Raw
foreach ($forbidden in @('Set-Content', 'Add-Content', 'Out-File', 'Remove-Item', 'New-Item', 'Start-Process', 'Invoke-WebRequest', 'Invoke-RestMethod')) {
    Assert-True -Condition ($sourceText -notmatch [regex]::Escape($forbidden)) -Message "Project inventory contains forbidden operation $forbidden."
}
try {
    New-File 'tool.ps1'
    New-File 'module.psm1'
    New-File 'svc\app.py'
    New-File 'web\package.json' '{}'
    New-File 'README.md' '# Fixture'
    New-File 'a\b\c\deep.csproj' '<Project />'
    # Technologies that exist only inside excluded folders must not be reported.
    New-File 'node_modules\only.lua'
    New-File '.git\only.blp'
    New-File 'bin\only.cpp'

    $before = Get-TreeState
    $shallow = @(& $inventory -Root $tempRoot -Depth 1)
    Assert-True -Condition ($shallow.Count -eq 1 -and $shallow[0].Exists) -Message 'Inventory did not report the fixture root.'
    $tech = @($shallow[0].Technologies)
    foreach ($expected in @('PowerShell', 'Python', 'Node', 'DataFormats', 'Documentation')) {
        Assert-True -Condition ($tech -contains $expected) -Message "Inventory missed $expected."
    }
    foreach ($absent in @('Lua/WoWAddon', 'GameData', 'Native', '.NET')) {
        Assert-True -Condition ($tech -notcontains $absent) -Message "Inventory reported $absent from an excluded folder or beyond the depth limit."
    }
    $signals = @($shallow[0].Signals)
    Assert-True -Condition ($signals -contains 'README.md' -and $signals -contains 'module.psm1') -Message 'Inventory signals are missing or not root-relative.'
    Assert-True -Condition (-not @($signals | Where-Object { $_ -match '^(?:[A-Za-z]:|\\)' }).Count) -Message 'Inventory signals leaked absolute paths.'

    $deep = @(& $inventory -Root $tempRoot -Depth 3)
    Assert-True -Condition (@($deep[0].Technologies) -contains '.NET') -Message 'Inventory did not honor a deeper -Depth.'

    $missing = @(& $inventory -Root (Join-Path $tempRoot 'does-not-exist'))
    Assert-True -Condition ($missing.Count -eq 1 -and -not $missing[0].Exists -and $missing[0].Error -eq 'Directory not found') -Message 'A missing root did not report Exists=false.'

    $json = (& $inventory -Root $tempRoot -Depth 1 -AsJson) | Out-String | ConvertFrom-Json
    Assert-True -Condition (@($json)[0].Exists -eq $true) -Message 'Inventory -AsJson did not produce parseable JSON.'

    # Registry mode keeps only absolute project paths and profile scopes.
    $registryPath = Join-Path ([IO.Path]::GetTempPath()) ('pswb-inv-reg-' + [guid]::NewGuid().ToString('N').Substring(0, 8) + '.json')
    try {
        $registry = [ordered]@{ projects = @(@{ path = $tempRoot }, @{ path = 'relative\project' }); profiles = @(@{ scope = $tempRoot }) }
        [IO.File]::WriteAllText($registryPath, ($registry | ConvertTo-Json -Depth 5))
        $fromRegistry = @(& $inventory -RegistryPath $registryPath -Depth 1)
        Assert-True -Condition ($fromRegistry.Count -eq 1 -and $fromRegistry[0].Exists) -Message 'Registry mode did not keep exactly the one unique absolute root.'
    } finally { if (Test-Path -LiteralPath $registryPath) { [IO.File]::Delete($registryPath) } }

    Assert-True -Condition ((Get-TreeState) -ceq $before) -Message 'Inventory changed the scanned tree.'
} finally {
    if (Test-Path -LiteralPath $tempRoot) { Remove-Item -LiteralPath $tempRoot -Recurse -Force }
}
'PowerShell Workbench project inventory contracts passed.'
