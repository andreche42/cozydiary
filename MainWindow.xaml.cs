using System.IO;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Shapes;
using System.Windows.Threading;
using CozyDiary.Models;
using CozyDiary.Services;
using Microsoft.Win32;

namespace CozyDiary;

public partial class MainWindow : Window
{
    private DiaryData _data = new();
    private DiaryEntry? _current;
    private readonly DispatcherTimer _timer = new() { Interval = TimeSpan.FromSeconds(20) };

    public MainWindow()
    {
        InitializeComponent();
        _data = StorageService.Load();
        ApplyColors();
        RefreshCharacter();
        RefreshEntries();
        RefreshReminders();
        RefreshStats();
        UpdateGreeting();
        _timer.Tick += (_, _) => CheckReminders();
        _timer.Start();
    }

    // ---------- Finestra ----------
    private void TopBar_MouseLeftButtonDown(object sender, MouseButtonEventArgs e)
    {
        if (e.ButtonState == MouseButtonState.Pressed) DragMove();
    }
    private void Minimize_Click(object sender, RoutedEventArgs e) => WindowState = WindowState.Minimized;
    private void Close_Click(object sender, RoutedEventArgs e) => Close();

    private void Save() => StorageService.Save(_data);

    private void UpdateGreeting()
    {
        var h = DateTime.Now.Hour;
        var saluto = h < 12 ? "Buongiorno" : h < 18 ? "Buon pomeriggio" : "Buonasera";
        GreetingText.Text = $"{saluto}! {_data.CharacterName} ti aspetta per scrivere.";
    }

    // ---------- Colori ----------
    private static Color Parse(string hex, Color fallback)
    {
        try { return (Color)ColorConverter.ConvertFromString(hex); } catch { return fallback; }
    }

    private void ApplyColors()
    {
        var accent = Parse(_data.AccentColor, Color.FromRgb(0x5B, 0x9B, 0xD5));
        var bg = Parse(_data.BackgroundColor, Color.FromRgb(0xF4, 0xFA, 0xFF));
        Application.Current.Resources["AccentBrush"] = new SolidColorBrush(accent);
        RootBorder.Background = new SolidColorBrush(bg);
        AccentBox.Text = _data.AccentColor;
    }

    private static string Hex(Color c) => $"#{c.R:X2}{c.G:X2}{c.B:X2}";

    private static Color Mix(Color a, Color b, double t) => Color.FromRgb(
        (byte)(a.R + (b.R - a.R) * t), (byte)(a.G + (b.G - a.G) * t), (byte)(a.B + (b.B - a.B) * t));

    private void SetPaletteFrom(Color main)
    {
        _data.AccentColor = Hex(main);
        _data.SoftColor = Hex(Mix(main, Colors.White, 0.75));
        _data.BackgroundColor = Hex(Mix(main, Colors.White, 0.92));
        ApplyColors();
    }

    private void ApplyAccent_Click(object sender, RoutedEventArgs e)
    {
        SetPaletteFrom(Parse(AccentBox.Text.Trim(), Color.FromRgb(0x5B, 0x9B, 0xD5)));
        Save();
    }

    private void ResetColors_Click(object sender, RoutedEventArgs e)
    {
        SetPaletteFrom(Color.FromRgb(0x5B, 0x9B, 0xD5));
        Save();
    }

    // ---------- Personaggio ----------
    private void RefreshCharacter()
    {
        CharacterNameBox.Text = _data.CharacterName;
        DescriptionBox.Text = _data.CharacterDescription;
        if (!string.IsNullOrEmpty(_data.CharacterImagePath) && File.Exists(_data.CharacterImagePath))
        {
            var bmp = new BitmapImage();
            bmp.BeginInit();
            bmp.UriSource = new Uri(_data.CharacterImagePath);
            bmp.CacheOption = BitmapCacheOption.OnLoad;
            bmp.EndInit();
            CharacterImage.Source = bmp;
            CharacterImage.Visibility = Visibility.Visible;
            AvatarCanvas.Visibility = Visibility.Collapsed;
        }
        else
        {
            CharacterImage.Visibility = Visibility.Collapsed;
            AvatarCanvas.Visibility = Visibility.Visible;
            DrawAvatar(_data.CharacterDescription);
        }
        UpdateGreeting();
    }

    private void PickImage_Click(object sender, RoutedEventArgs e)
    {
        var dlg = new OpenFileDialog { Filter = "Immagini|*.png;*.jpg;*.jpeg;*.bmp;*.gif" };
        if (dlg.ShowDialog() != true) return;
        _data.CharacterName = string.IsNullOrWhiteSpace(CharacterNameBox.Text) ? _data.CharacterName : CharacterNameBox.Text.Trim();
        _data.CharacterImagePath = StorageService.CopyCharacterImage(dlg.FileName);
        var dominant = ExtractDominantColor(_data.CharacterImagePath);
        if (dominant.HasValue) SetPaletteFrom(dominant.Value);
        Save();
        RefreshCharacter();
    }

    private static Color? ExtractDominantColor(string path)
    {
        try
        {
            var bmp = new BitmapImage();
            bmp.BeginInit();
            bmp.UriSource = new Uri(path);
            bmp.DecodePixelWidth = 80;
            bmp.CacheOption = BitmapCacheOption.OnLoad;
            bmp.EndInit();
            var converted = new FormatConvertedBitmap(bmp, PixelFormats.Bgra32, null, 0);
            int w = converted.PixelWidth, h = converted.PixelHeight, stride = w * 4;
            var pixels = new byte[h * stride];
            converted.CopyPixels(pixels, stride, 0);
            var buckets = new Dictionary<int, (long r, long g, long b, int n, double score)>();
            for (int i = 0; i < pixels.Length; i += 4)
            {
                byte b = pixels[i], g = pixels[i + 1], r = pixels[i + 2], a = pixels[i + 3];
                if (a < 200) continue;
                int max = Math.Max(r, Math.Max(g, b)), min = Math.Min(r, Math.Min(g, b));
                if (max > 245 && min > 245) continue; // quasi bianco
                if (max < 25) continue;               // quasi nero
                int key = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
                double vivid = (max - min) / 255.0;
                buckets.TryGetValue(key, out var cur);
                buckets[key] = (cur.r + r, cur.g + g, cur.b + b, cur.n + 1, cur.score + 1 + vivid * 2);
            }
            if (buckets.Count == 0) return null;
            var best = buckets.Values.OrderByDescending(v => v.score).First();
            return Color.FromRgb((byte)(best.r / best.n), (byte)(best.g / best.n), (byte)(best.b / best.n));
        }
        catch { return null; }
    }

    private void CreateFromDescription_Click(object sender, RoutedEventArgs e)
    {
        _data.CharacterName = string.IsNullOrWhiteSpace(CharacterNameBox.Text) ? _data.CharacterName : CharacterNameBox.Text.Trim();
        _data.CharacterDescription = DescriptionBox.Text.Trim();
        _data.CharacterImagePath = "";
        // Palette dal colore della felpa descritto, altrimenti azzurro
        var d = _data.CharacterDescription.ToLowerInvariant();
        var main =
            d.Contains("rosa") ? Color.FromRgb(0xE8, 0x8F, 0xB5) :
            d.Contains("verde") ? Color.FromRgb(0x6F, 0xB8, 0x8A) :
            d.Contains("viola") ? Color.FromRgb(0x9B, 0x8F, 0xD5) :
            d.Contains("giallo") || d.Contains("gialla") ? Color.FromRgb(0xE0, 0xB8, 0x4F) :
            Color.FromRgb(0x5B, 0x9B, 0xD5);
        SetPaletteFrom(main);
        Save();
        RefreshCharacter();
    }

    // Avatar originale disegnato con forme WPF in base alle parole chiave
    private void DrawAvatar(string description)
    {
        AvatarCanvas.Children.Clear();
        var d = (description ?? "").ToLowerInvariant();

        Color hair =
            d.Contains("biond") ? Color.FromRgb(0xF2, 0xD3, 0x7E) :
            d.Contains("ner") ? Color.FromRgb(0x33, 0x2B, 0x2B) :
            d.Contains("ross") ? Color.FromRgb(0xC0, 0x5A, 0x2E) :
            d.Contains("rosa") && d.Contains("capelli") ? Color.FromRgb(0xF4, 0xA7, 0xC3) :
            d.Contains("azzurr") && d.Contains("capelli") ? Color.FromRgb(0x8F, 0xC8, 0xE8) :
            Color.FromRgb(0x7A, 0x4A, 0x2B); // castani
        Color hoodie =
            d.Contains("felpa rosa") ? Color.FromRgb(0xF6, 0xC6, 0xDA) :
            d.Contains("felpa verde") ? Color.FromRgb(0xB7, 0xE3, 0xC8) :
            d.Contains("felpa viola") ? Color.FromRgb(0xD3, 0xC6, 0xF2) :
            d.Contains("felpa gialla") ? Color.FromRgb(0xF9, 0xE7, 0x9B) :
            Color.FromRgb(0xB9, 0xDC, 0xF7); // celeste

        void Add(Shape s, double x, double y) { Canvas.SetLeft(s, x); Canvas.SetTop(s, y); AvatarCanvas.Children.Add(s); }
        Ellipse Ell(double w, double h, Color c) => new() { Width = w, Height = h, Fill = new SolidColorBrush(c) };

        // Orecchie animali
        if (d.Contains("gatto")) { Add(new Polygon { Points = new PointCollection { new(14, 16), new(20, 2), new(26, 14) }, Fill = new SolidColorBrush(hair) }, 0, 0);
                                   Add(new Polygon { Points = new PointCollection { new(34, 14), new(40, 2), new(46, 16) }, Fill = new SolidColorBrush(hair) }, 0, 0); }
        if (d.Contains("orso") || d.Contains("coniglio"))
        {
            double eh = d.Contains("coniglio") ? 22 : 12;
            Add(Ell(12, eh, hair), 10, 0); Add(Ell(12, eh, hair), 38, 0);
        }
        // Capelli, viso, felpa
        Add(Ell(44, 44, hair), 8, 4);
        Add(Ell(36, 36, Color.FromRgb(0xFF, 0xE3, 0xC9)), 12, 12);
        Add(new System.Windows.Shapes.Rectangle { Width = 40, Height = 18, RadiusX = 9, RadiusY = 9, Fill = new SolidColorBrush(hoodie) }, 10, 44);
        // Occhi e bocca
        Add(Ell(4, 6, Color.FromRgb(0x33, 0x2B, 0x2B)), 22, 27);
        Add(Ell(4, 6, Color.FromRgb(0x33, 0x2B, 0x2B)), 34, 27);
        Add(new System.Windows.Shapes.Path
        {
            Stroke = new SolidColorBrush(Color.FromRgb(0xB0, 0x5A, 0x6B)), StrokeThickness = 2,
            Data = Geometry.Parse("M 25,38 Q 30,42 35,38")
        }, 0, 0);
        // Guance rosa
        if (d.Contains("guance") || d.Contains("rosa")) { Add(Ell(8, 5, Color.FromRgb(0xFF, 0x9D, 0xB0)), 16, 34); Add(Ell(8, 5, Color.FromRgb(0xFF, 0x9D, 0xB0)), 36, 34); }
        // Fiocco
        if (d.Contains("fiocco"))
        {
            var bow = Color.FromRgb(0x5B, 0x9B, 0xD5);
            Add(new Polygon { Points = new PointCollection { new(38, 8), new(50, 2), new(50, 14) }, Fill = new SolidColorBrush(bow) }, 0, 0);
            Add(new Polygon { Points = new PointCollection { new(38, 8), new(28, 2), new(28, 14) }, Fill = new SolidColorBrush(bow) }, 0, 0);
            Add(Ell(6, 6, bow), 35, 5);
        }
        // Cuffie
        if (d.Contains("cuffie"))
        {
            Add(new System.Windows.Shapes.Path { Stroke = new SolidColorBrush(Color.FromRgb(0x8F, 0xC8, 0xE8)), StrokeThickness = 4, Data = Geometry.Parse("M 12,30 A 20,20 0 0 1 48,30") }, 0, 0);
            Add(new System.Windows.Shapes.Rectangle { Width = 8, Height = 14, RadiusX = 4, RadiusY = 4, Fill = new SolidColorBrush(Color.FromRgb(0x8F, 0xC8, 0xE8)) }, 7, 26);
            Add(new System.Windows.Shapes.Rectangle { Width = 8, Height = 14, RadiusX = 4, RadiusY = 4, Fill = new SolidColorBrush(Color.FromRgb(0x8F, 0xC8, 0xE8)) }, 45, 26);
        }
        // Stella gialla
        if (d.Contains("stella"))
            Add(new Polygon
            {
                Fill = new SolidColorBrush(Color.FromRgb(0xFF, 0xD9, 0x3D)),
                Points = new PointCollection { new(50, 40), new(52, 46), new(58, 46), new(53, 50), new(55, 56), new(50, 52), new(45, 56), new(47, 50), new(42, 46), new(48, 46) }
            }, 0, 0);
        // Occhiali
        if (d.Contains("occhiali"))
        {
            Add(new Ellipse { Width = 13, Height = 13, Stroke = Brushes.DimGray, StrokeThickness = 2 }, 16, 24);
            Add(new Ellipse { Width = 13, Height = 13, Stroke = Brushes.DimGray, StrokeThickness = 2 }, 31, 24);
        }
        // Corona
        if (d.Contains("corona"))
            Add(new Polygon
            {
                Fill = new SolidColorBrush(Color.FromRgb(0xFF, 0xC9, 0x2E)),
                Points = new PointCollection { new(18, 10), new(22, 0), new(28, 8), new(32, 0), new(38, 8), new(42, 0), new(44, 10) }
            }, 0, 0);
    }

    // ---------- Diario ----------
    private void RefreshEntries()
    {
        EntriesList.ItemsSource = null;
        EntriesList.ItemsSource = _data.Entries.OrderByDescending(e => e.Date).ToList();
    }

    private void EntriesList_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (EntriesList.SelectedItem is not DiaryEntry entry) return;
        _current = entry;
        TitleBox.Text = entry.Title;
        DateBox.SelectedDate = entry.Date;
        SongBox.Text = entry.Song;
        TextBoxEntry.Text = entry.Text;
        foreach (ComboBoxItem item in MoodBox.Items)
            if ((string)item.Content == entry.Mood) MoodBox.SelectedItem = item;
    }

    private void NewEntry_Click(object sender, RoutedEventArgs e)
    {
        _current = null;
        EntriesList.SelectedItem = null;
        TitleBox.Text = ""; SongBox.Text = ""; TextBoxEntry.Text = "";
        DateBox.SelectedDate = DateTime.Today;
        MoodBox.SelectedIndex = 1;
        TitleBox.Focus();
    }

    private void SaveEntry_Click(object sender, RoutedEventArgs e)
    {
        var entry = _current ?? new DiaryEntry();
        entry.Title = string.IsNullOrWhiteSpace(TitleBox.Text) ? "Senza titolo" : TitleBox.Text.Trim();
        entry.Date = DateBox.SelectedDate ?? DateTime.Today;
        entry.Mood = (MoodBox.SelectedItem as ComboBoxItem)?.Content?.ToString() ?? "Tranquillo";
        entry.Song = SongBox.Text.Trim();
        entry.Text = TextBoxEntry.Text;
        if (_current == null) _data.Entries.Add(entry);
        _current = entry;
        Save();
        RefreshEntries();
        RefreshStats();
        MessageBox.Show("Pagina salvata 🧸", "CozyDiary");
    }

    private void DeleteEntry_Click(object sender, RoutedEventArgs e)
    {
        if (_current == null) return;
        if (MessageBox.Show("Eliminare questa pagina?", "CozyDiary", MessageBoxButton.YesNo) != MessageBoxResult.Yes) return;
        _data.Entries.Remove(_current);
        _current = null;
        Save();
        RefreshEntries();
        RefreshStats();
        NewEntry_Click(sender, e);
    }

    // ---------- Promemoria ----------
    private void RefreshReminders()
    {
        RemindersList.ItemsSource = null;
        RemindersList.ItemsSource = _data.Reminders.OrderBy(r => r.Time).ToList();
    }

    private void AddReminder_Click(object sender, RoutedEventArgs e)
    {
        if (!TimeSpan.TryParse(ReminderTimeBox.Text.Trim(), out var t))
        {
            MessageBox.Show("Scrivi l'ora come HH:mm, esempio 20:00", "CozyDiary");
            return;
        }
        _data.Reminders.Add(new ReminderItem
        {
            Time = t.ToString(@"hh\:mm"),
            Message = string.IsNullOrWhiteSpace(ReminderMessageBox.Text) ? "È ora di scrivere nel diario 🧸" : ReminderMessageBox.Text.Trim()
        });
        Save();
        RefreshReminders();
    }

    private void DeleteReminder_Click(object sender, RoutedEventArgs e)
    {
        if (RemindersList.SelectedItem is not ReminderItem r) return;
        _data.Reminders.Remove(r);
        Save();
        RefreshReminders();
    }

    private void CheckReminders()
    {
        var now = DateTime.Now;
        foreach (var r in _data.Reminders.Where(r => r.Enabled))
        {
            if (r.Time == now.ToString("HH:mm") && r.LastShownDate != now.ToString("yyyy-MM-dd"))
            {
                r.LastShownDate = now.ToString("yyyy-MM-dd");
                Save();
                if (WindowState == WindowState.Minimized) WindowState = WindowState.Normal;
                Activate();
                MessageBox.Show(r.Message, "CozyDiary ⏰");
            }
        }
    }

    // ---------- Statistiche ----------
    private void RefreshStats()
    {
        var entries = _data.Entries;
        int words = entries.Sum(e => e.Text.Split(' ', StringSplitOptions.RemoveEmptyEntries).Length);
        var mood = entries.GroupBy(e => e.Mood).OrderByDescending(g => g.Count()).FirstOrDefault()?.Key ?? "—";
        var song = entries.Where(e => e.Song.Length > 0).GroupBy(e => e.Song)
                          .OrderByDescending(g => g.Count()).FirstOrDefault()?.Key ?? "—";
        var days = entries.Select(e => e.Date.Date).Distinct().OrderByDescending(d => d).ToList();
        int streak = 0;
        var cursor = DateTime.Today;
        if (!days.Contains(cursor)) cursor = cursor.AddDays(-1);
        while (days.Contains(cursor)) { streak++; cursor = cursor.AddDays(-1); }

        StatsText.Text =
            $"📖 Pagine scritte: {entries.Count}\n" +
            $"🔥 Giorni di fila: {streak}\n" +
            $"✍️ Parole totali: {words}\n" +
            $"💙 Umore più frequente: {mood}\n" +
            $"🎵 Canzone più ascoltata: {song}";
    }
}
