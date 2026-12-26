$src='U:\AI_Agent_Hardware\boards\boardA-stm32f103\eprj3\pcb\PCB1.epcb2'
$lines=[System.IO.File]::ReadAllLines($src)
function Get-Payload($line){ $i=$line.IndexOf('||'); if($i -lt 0){ return '' }; $line.Substring($i+2).TrimEnd('|') }
# NET 记录
Write-Output '=== NET records ==='
foreach($ln in $lines){
  if($ln.StartsWith('{"type":"NET"')){
    $pl=Get-Payload $ln
    Write-Output $pl.Substring(0,[Math]::Min(160,$pl.Length))
  }
}
# 按 netName 统计 LINE / VIA
$lineStat=@{}; $viaStat=@{}
foreach($ln in $lines){
  if($ln.StartsWith('{"type":"LINE"')){
    try{ $pl=Get-Payload $ln | ConvertFrom-Json; if($pl.netName){ $lineStat[$pl.netName]=1+$lineStat[$pl.netName] } }catch{}
  } elseif($ln.StartsWith('{"type":"VIA"')){
    try{ $pl=Get-Payload $ln | ConvertFrom-Json; if($pl.netName){ $viaStat[$pl.netName]=1+$viaStat[$pl.netName] } }catch{}
  }
}
Write-Output '=== LINE count by net ==='
$lineStat.GetEnumerator() | Sort-Object Value -Descending | ForEach-Object { Write-Output ("  {0}: {1}" -f $_.Key,$_.Value) }
Write-Output '=== VIA count by net ==='
$viaStat.GetEnumerator() | Sort-Object Value -Descending | ForEach-Object { Write-Output ("  {0}: {1}" -f $_.Key,$_.Value) }
