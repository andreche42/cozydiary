namespace CozyDiary.Models;

public class DiaryData
{
    public string CharacterName { get; set; } = "Il mio personaggio";
    public string CharacterDescription { get; set; } = "";
    public string CharacterImagePath { get; set; } = "";
    public string AccentColor { get; set; } = "#5B9BD5";
    public string SoftColor { get; set; } = "#DCEEFF";
    public string BackgroundColor { get; set; } = "#F4FAFF";
    public List<DiaryEntry> Entries { get; set; } = new();
    public List<ReminderItem> Reminders { get; set; } = new();
}

public class DiaryEntry
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public DateTime Date { get; set; } = DateTime.Today;
    public string Title { get; set; } = "";
    public string Text { get; set; } = "";
    public string Mood { get; set; } = "Tranquillo";
    public string Song { get; set; } = "";
    public override string ToString() => $"{Date:dd/MM/yyyy}  {Title}  ·  {Mood}";
}

public class ReminderItem
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Time { get; set; } = "20:00"; // HH:mm
    public string Message { get; set; } = "È ora di scrivere nel diario 🧸";
    public bool Enabled { get; set; } = true;
    public string LastShownDate { get; set; } = "";
    public override string ToString() => $"{(Enabled ? "⏰" : "💤")} {Time} — {Message}";
}
