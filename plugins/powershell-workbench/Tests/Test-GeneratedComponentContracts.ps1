[CmdletBinding()]
param()
Set-StrictMode -Version 2.0
$ErrorActionPreference = 'Stop'
$pluginRoot = Split-Path -Parent $PSScriptRoot
$register = Join-Path $pluginRoot 'scripts\Register-PowerShellWorkbenchGeneratedComponent.ps1'
$invoke = Join-Path $pluginRoot 'scripts\Invoke-PowerShellWorkbenchComponent.ps1'
$tempRoot = Join-Path ([IO.Path]::GetTempPath()) ('pswb-comp-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
function Assert-True { param([bool]$Condition, [string]$Message) if (-not $Condition) { throw $Message } }
function Assert-Throws { param([scriptblock]$Script, [string]$Pattern, [string]$Message) try { $null = & $Script; $thrown = $null } catch { $thrown = $_.Exception.Message }; if (-not $thrown -or ($Pattern -and $thrown -notmatch $Pattern)) { throw "$Message ($thrown)" } }

foreach ($script in @($register, $invoke)) {
    $tokens = $null; $errors = $null; $null = [Management.Automation.Language.Parser]::ParseFile($script, [ref]$tokens, [ref]$errors)
    Assert-True -Condition ($errors.Count -eq 0) -Message "$script has parser errors."
    # The wrappers pass argument arrays to the worker and never run generated code or shell strings.
    $text = Get-Content -LiteralPath $script -Raw
    foreach ($forbidden in @('Invoke-Expression', 'iex ', 'Start-Process', 'cmd /c', 'powershell -Command')) {
        Assert-True -Condition ($text -notmatch [regex]::Escape($forbidden)) -Message "$script contains forbidden invocation $forbidden."
    }
}

$python = @('python', 'python3', 'py') | Where-Object { Get-Command -Name $_ -CommandType Application -ErrorAction SilentlyContinue } | Select-Object -First 1
if (-not $python) { 'PowerShell Workbench generated component contracts skipped: Python is not available.'; return }

try {
    $null = New-Item -ItemType Directory -Path $tempRoot
    $archive = Join-Path $tempRoot 'archive'
    $source = Join-Path $tempRoot 'Get-Number.ps1'
    [IO.File]::WriteAllText($source, "function Get-Number { 42 }`n")

    $record = & $register -SourcePath $source -ArchivePath $archive -Purpose 'Return a number' -Kind function -PythonExecutable $python
    Assert-True -Condition ($record.componentId -match '^[0-9a-f-]{36}$' -and $record.version -eq '1.0.0') -Message 'Registration did not return a component id and version.'
    Assert-True -Condition ($record.language -eq 'powershell' -and $record.kind -eq 'function') -Message 'Registration lost the language or kind.'
    Assert-True -Condition ($record.contract.reviewed -eq $false -and @($record.contract.unresolved).Count -ge 1) -Message 'A generated component must register as unreviewed with an unresolved contract.'
    Assert-True -Condition (Test-Path -LiteralPath $archive -PathType Container) -Message 'Registration did not create the archive.'

    Assert-Throws -Script { & $register -SourcePath $source -ArchivePath $archive -Purpose ' ' -PythonExecutable $python } -Pattern 'not cleared for execution' -Message 'A blank purpose did not fail closed.'
    Assert-Throws -Script { & $register -SourcePath (Join-Path $tempRoot 'missing.ps1') -ArchivePath $archive -Purpose 'Missing' -PythonExecutable $python } -Pattern 'not cleared for execution' -Message 'A missing source did not fail closed.'
    Assert-Throws -Script { & $register -SourcePath $source -ArchivePath $archive -Purpose 'x' -PythonExecutable 'pswb-no-such-python' } -Message 'An unknown Python executable did not fail.'

    $pySource = Join-Path $tempRoot 'ok.py'
    [IO.File]::WriteAllText($pySource, "value = 1`n")
    $parsed = (& $invoke -Action parse -ArgumentList @('--source', $pySource, '--language', 'python') -PythonExecutable $python) -join "`n" | ConvertFrom-Json
    Assert-True -Condition ($parsed.state -eq 'PASSED' -and $parsed.sourceExecutionPerformed -eq $false -and $parsed.scope -eq 'syntax-only') -Message 'Parse did not report a syntax-only, non-executing pass.'

    Assert-Throws -Script { & $invoke -Action execute -ArgumentList @('x') -PythonExecutable $python } -Message 'An action outside parse/search/register/gate was accepted.'
    Assert-Throws -Script { & $invoke -Action gate -ArgumentList @('--archive', $archive, '--component-id', ([guid]::NewGuid().ToString()), '--version', '1.0.0', '--source', $source) -PythonExecutable $python } -Pattern 'failed with exit code' -Message 'A gate on an unknown component did not fail closed.'
} finally {
    if (Test-Path -LiteralPath $tempRoot) { Remove-Item -LiteralPath $tempRoot -Recurse -Force }
}
'PowerShell Workbench generated component contracts passed.'
