param(
  [Parameter(Mandatory = $true)][string]$Manifest,
  [string]$Voice = "",
  [int]$Rate = 3
)
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Speech

$code = @'
using System;
using System.IO;
using System.Speech.Synthesis;
using System.Text;

// Synthesize each manifest line (a clause) into its own WAV file.
// Line format: key \t absolute-wav-path \t text
public class VkSapi
{
    public static void Run(string manifest, string voice, int rate)
    {
        var lines = File.ReadAllLines(manifest, Encoding.UTF8);
        using (var s = new SpeechSynthesizer())
        {
            if (!string.IsNullOrEmpty(voice))
            {
                try { s.SelectVoice(voice); } catch { /* keep the default voice */ }
            }
            s.Rate = rate;
            foreach (var line in lines)
            {
                if (line.Length == 0) continue;
                var parts = line.Split(new char[] { '\t' }, 3);
                if (parts.Length < 3) continue;
                s.SetOutputToWaveFile(parts[1]);
                s.Speak(parts[2]);
                s.SetOutputToNull();
            }
        }
    }
}
'@

if (-not ("VkSapi" -as [type])) {
  Add-Type -TypeDefinition $code -ReferencedAssemblies System.Speech
}
[VkSapi]::Run($Manifest, $Voice, $Rate)
Write-Output "ok"
