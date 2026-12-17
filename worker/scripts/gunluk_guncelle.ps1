# Kariyer Kapısı + Resmî Gazete + SBB Kamu İlan kaynaklarından yeni KPSS ilanlarını tarar
# ve sonucu worker/logs/guncelle.log dosyasına kaydeder.
$ErrorActionPreference = "Continue"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$WorkerDir = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$LogDir = Join-Path $WorkerDir "logs"
$LogFile = Join-Path $LogDir "guncelle.log"

New-Item -ItemType Directory -Path $LogDir -Force | Out-Null

$Timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
Add-Content -Path $LogFile -Encoding UTF8 -Value "`n=== [$Timestamp] Çoklu Kaynak KPSS İlan Güncellemesi Başladı (Kariyer Kapısı + Resmî Gazete + SBB) ==="

Set-Location $WorkerDir

$UvPath = (Get-Command uv -ErrorAction SilentlyContinue).Source
if (-not $UvPath) {
    $UvPath = Join-Path $env:USERPROFILE ".local\bin\uv.exe"
}

if (-not (Test-Path $UvPath)) {
    Add-Content -Path $LogFile -Encoding UTF8 -Value "HATA: uv.exe bulunamadı ($UvPath)."
    exit 1
}

& $UvPath run python main.py --rg-days 3 2>&1 | ForEach-Object {
    $line = "$_"
    Add-Content -Path $LogFile -Encoding UTF8 -Value $line
}
$ExitCode = $LASTEXITCODE
$EndTime = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
Add-Content -Path $LogFile -Encoding UTF8 -Value "=== [$EndTime] Tamamlandı (Çıkış Kodu: $ExitCode) ==="

exit $ExitCode
