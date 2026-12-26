$src='U:\AI_Agent_Hardware\boards\boardA-stm32f103\eprj3\pcb\PCB1.epcb2'
$lines=[System.IO.File]::ReadAllLines($src)
function Get-Payload($line){ $i=$line.IndexOf('||'); $line.Substring($i+2).TrimEnd('|') }
foreach($n in 21847,21848){
  $ln=$lines[$n-1]
  if(-not $ln.Contains('LAYER_FILL')){ Write-Output "line $n not LAYER_FILL"; continue }
  $obj=Get-Payload $ln | ConvertFrom-Json
  Write-Output "=== line $n items=$($obj.fill.Count)"
  $obj.fill | Group-Object partitionId | ForEach-Object {
    $nets=($_.Group | ForEach-Object { $_.netName }) | Group-Object | ForEach-Object { "$($_.Name)x$($_.Count)" }
    Write-Output ("  partitionId='{0}' items={1} nets: {2}" -f $_.Name, $_.Count, ($nets -join ' '))
  }
  # 每个分区取第一个填充块的包围盒（粗略：path 数值 min/max）
  foreach($grp in ($obj.fill | Group-Object partitionId)){
    $it=$grp.Group[0]
    $nums=New-Object System.Collections.Generic.List[double]
    foreach($sub in $it.path){ foreach($tok in $sub){ $d=0.0; if([double]::TryParse([string]$tok,[ref]$d)){ $nums.Add($d) } } }
    $min=($nums | Measure-Object -Minimum).Minimum; $max=($nums | Measure-Object -Maximum).Maximum
    Write-Output ("    first-item id={0} net={1} xrange~[{2:F0}..{3:F0}]" -f $it.id, $it.netName, $min, $max)
  }
}
