#Requires -Version 5.1
param([Parameter(Mandatory=$true)][string]$RepoDir,
      [Parameter(Mandatory=$true)][string]$JobFile,
      [Parameter(Mandatory=$true)][string]$Branch)
$ErrorActionPreference = 'Stop'
$env:GIT_TERMINAL_PROMPT = '0'
$env:GCM_INTERACTIVE = 'Never'
$Job = Get-Content -LiteralPath $JobFile -Raw -Encoding UTF8 | ConvertFrom-Json
$Job | Add-Member -NotePropertyName pid -NotePropertyValue $PID -Force
function Save-Job($State, $Message) {
    $Job.state = $State; $Job.message = $Message
    $TempJob = "$JobFile.$PID.tmp"
    [IO.File]::WriteAllText($TempJob, ($Job | ConvertTo-Json -Compress), (New-Object Text.UTF8Encoding $false))
    [IO.File]::Replace($TempJob, $JobFile, "$JobFile.bak")
}
$Apps = @(Get-Process -Name Illustrator -ErrorAction SilentlyContinue | ForEach-Object { try { $_.Path } catch {} } | Where-Object { $_ } | Select-Object -Unique)
$Closed = $false
# Call after the final Save-Job: the reopened panel reads the result.
function Open-ClosedApps {
    if (-not $Closed) { return }
    foreach ($App in $Apps) { try { Start-Process -FilePath $App } catch {} }
}
try {
    Save-Job 'waiting' 'Illustrator 종료를 기다리고 있습니다. 저장 확인 창을 확인하세요.'
    # Ask for a normal quit from outside, as if the user closed the window. app.quit() called from the panel's
    # own script left Illustrator and the panel waiting on each other when a document had to be saved.
    Get-Process -Name Illustrator -ErrorAction SilentlyContinue | ForEach-Object { try { [void]$_.CloseMainWindow() } catch {} }
    $Waited = 0
    while (Get-Process -Name Illustrator -ErrorAction SilentlyContinue) {
        if ($Waited -ge 120) { throw 'Illustrator가 종료되지 않아 업데이트를 취소했습니다. 다시 시도하세요.' }
        Start-Sleep -Seconds 2
        $Waited += 2
    }
    $Closed = $true
    Save-Job 'running' 'Git 갱신과 설치를 진행하고 있습니다. 권한 확인 창에서 예를 누르세요.'
    $CurrentBranch = & git -C $RepoDir symbolic-ref --quiet --short HEAD
    if ($LASTEXITCODE -ne 0 -or $CurrentBranch -ne $Branch) { throw '브랜치가 변경되었습니다. 패널에서 다시 확인하세요.' }
    $Changes = & git -C $RepoDir status --porcelain --untracked-files=no
    if ($LASTEXITCODE -ne 0 -or $Changes) { throw '로컬 변경이 있어 중단했습니다. 변경을 정리한 뒤 다시 시도하세요.' }
    & git -C $RepoDir pull --ff-only *> $Job.log
    if ($LASTEXITCODE -ne 0) { throw "Git 갱신에 실패했습니다. 로그: $($Job.log)" }
    # Load the newly pulled setup, not an old copy already running during pull.
    & powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $RepoDir 'setup-windows.ps1') *>> $Job.log
    if ($LASTEXITCODE -ne 0) { throw "설치에 실패했습니다. 로그: $($Job.log)" }
    Save-Job 'done' '업데이트 완료. 액션이 변경되었다면 파일 > 스크립트 > setup을 실행하세요.'
    Open-ClosedApps
} catch {
    Save-Job 'failed' $_.Exception.Message
    Open-ClosedApps
    exit 1
}
