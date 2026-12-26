$src='U:\AI_Agent_Hardware\boards\boardA-stm32f103\eprj3\pcb\PCB1.epcb2'
$lines=[System.IO.File]::ReadAllLines($src)
function Get-Payload($line){ $i=$line.IndexOf('||'); $line.Substring($i+2).TrimEnd('|') }
$ln=$lines[21847]
$obj=Get-Payload $ln | ConvertFrom-Json
Write-Output "L16 items=$($obj.fill.Count)"
$i=0
foreach($it in $obj.fill){
  $xs=New-Object System.Collections.Generic.List[double]; $ys=New-Object System.Collections.Generic.List[double]
  foreach($sub in $it.path){
    for($k=0;$k -lt $sub.Count;$k++){
      $d=0.0; if([double]::TryParse([string]$sub[$k],[ref]$d)){
        # 位置奇偶难辨，全部收集后按奇偶拆会有偏差；用首段推断
      }
    }
  }
  # 简化：用子路径首两个数为 x,y
  foreach($sub in $it.path){
    for($k=0;($k+1) -lt $sub.Count;$k+=3){
      $x=0.0;$y=0.0
      if([double]::TryParse([string]$sub[$k],[ref]$x) -and [double]::TryParse([string]$sub[$k+1],[ref]$y)){
        $xs.Add($x); $ys.Add($y)
      }
    }
  }
  $bb="x[{0:F0}..{1:F0}] y[{2:F0}..{3:F0}]" -f (($xs|Measure-Object -Minimum).Minimum),(($xs|Measure-Object -Maximum).Maximum),(($ys|Measure-Object -Minimum).Minimum),(($ys|Measure-Object -Maximum).Maximum)
  Write-Output ("  [{0}] id={1} net={2} part='{3}' grp={4} subs={5} bbox~{6}" -f $i,$it.id,$it.netName,$it.partitionId,$it.groupId,$it.path.Count,$bb)
  $i++
}
