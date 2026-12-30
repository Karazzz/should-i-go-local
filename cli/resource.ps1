# Add the Node 24 SEA blob as an RT_RCDATA resource on a build-only copy.
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class ResourceWriter {
  [DllImport("kernel32.dll", CharSet=CharSet.Unicode, SetLastError=true)]
  public static extern IntPtr BeginUpdateResource(string path, bool clear);
  [DllImport("kernel32.dll", CharSet=CharSet.Unicode, SetLastError=true)]
  public static extern bool UpdateResource(IntPtr handle, IntPtr type, string name, ushort lang, byte[] data, uint count);
  [DllImport("kernel32.dll", CharSet=CharSet.Unicode, SetLastError=true)]
  public static extern bool EndUpdateResource(IntPtr handle, bool discard);
}
'@
$data = [IO.File]::ReadAllBytes($env:SEA_BLOB)
$handle = [ResourceWriter]::BeginUpdateResource($env:SEA_EXE, $false)
if ($handle -eq [IntPtr]::Zero) { throw 'Cannot open Node copy for resource update' }
$ok = [ResourceWriter]::UpdateResource($handle, [IntPtr]10, 'NODE_SEA_BLOB', 0, $data, $data.Length)
if (![ResourceWriter]::EndUpdateResource($handle, !$ok) -or !$ok) { throw 'Cannot add Node SEA resource' }
