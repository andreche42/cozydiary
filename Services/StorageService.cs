using System.IO;
using System.Text.Json;
using CozyDiary.Models;

namespace CozyDiary.Services;

public static class StorageService
{
    public static string Folder =>
        Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "CozyDiary");

    private static string FilePath => Path.Combine(Folder, "diary.json");

    public static DiaryData Load()
    {
        try
        {
            if (File.Exists(FilePath))
            {
                var json = File.ReadAllText(FilePath);
                return JsonSerializer.Deserialize<DiaryData>(json) ?? new DiaryData();
            }
        }
        catch { /* file corrotto: si riparte puliti */ }
        return new DiaryData();
    }

    public static void Save(DiaryData data)
    {
        Directory.CreateDirectory(Folder);
        var json = JsonSerializer.Serialize(data, new JsonSerializerOptions { WriteIndented = true });
        File.WriteAllText(FilePath, json);
    }

    public static string CopyCharacterImage(string sourcePath)
    {
        Directory.CreateDirectory(Folder);
        var dest = Path.Combine(Folder, "character" + Path.GetExtension(sourcePath).ToLowerInvariant());
        File.Copy(sourcePath, dest, overwrite: true);
        return dest;
    }
}
