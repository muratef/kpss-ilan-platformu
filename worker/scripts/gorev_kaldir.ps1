# Windows Görev Zamanlayıcısı'ndaki KPSS ilan güncelleme görevini kaldırır.
$TaskName = "KPSS-Ilan-Gunluk-Guncelleme"

if (Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue) {
    Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false
    Write-Output "Görev kaldırıldı: $TaskName"
} else {
    Write-Output "Kaldırılacak görev bulunamadı: $TaskName"
}
