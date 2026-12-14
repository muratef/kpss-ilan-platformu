# Windows Görev Zamanlayıcısı'na günlük KPSS ilan güncelleme görevini ekler (Yönetici izni gerekmez).
$ErrorActionPreference = "Stop"

$TaskName = "KPSS-Ilan-Gunluk-Guncelleme"
$ScriptPath = (Resolve-Path (Join-Path $PSScriptRoot "gunluk_guncelle.ps1")).Path

$Action = New-ScheduledTaskAction `
    -Execute "powershell.exe" `
    -Argument "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$ScriptPath`""

# Her gün 09:30'da çalışır; bilgisayar o saatte kapalıysa açıldığında otomatik tamamlar
$Trigger = New-ScheduledTaskTrigger -Daily -At "09:30"
$Settings = New-ScheduledTaskSettingsSet `
    -StartWhenAvailable `
    -AllowStartIfOnBatteries `
    -DontStopIfGoingOnBatteries `
    -ExecutionTimeLimit (New-TimeSpan -Minutes 15)

Register-ScheduledTask `
    -TaskName $TaskName `
    -Action $Action `
    -Trigger $Trigger `
    -Settings $Settings `
    -Description "kamuilan.sbb.gov.tr üzerindeki yeni KPSS ilanlarını günde 1 kez nazik şekilde kontrol eder." `
    -Force | Out-Null

Write-Output "Görev başarıyla kuruldu: $TaskName (Her gün 09:30, kapalıysa bilgisayar açıldığında çalışır)"
