/**
 * Google's file picker, loaded on demand. With the drive.file scope, a spreadsheet
 * the merchant picks here is the only kind of file the app can read.
 */

interface PickerDoc {
  id: string;
  name: string;
}
interface PickerData {
  action: string;
  docs?: PickerDoc[];
}
interface PickerBuilder {
  setAppId(id: string): PickerBuilder;
  setOAuthToken(token: string): PickerBuilder;
  setDeveloperKey(key: string): PickerBuilder;
  setLocale(locale: string): PickerBuilder;
  setTitle(title: string): PickerBuilder;
  addView(view: unknown): PickerBuilder;
  setCallback(cb: (data: PickerData) => void): PickerBuilder;
  build(): { setVisible(v: boolean): void };
}
interface PickerNamespace {
  PickerBuilder: new () => PickerBuilder;
  DocsView: new (viewId: string) => { setMode(mode: string): unknown; setIncludeFolders(v: boolean): unknown };
  ViewId: { SPREADSHEETS: string };
  DocsViewMode: { LIST: string };
  Action: { PICKED: string; CANCEL: string };
}
interface GoogleWindow {
  gapi?: { load(name: string, cb: () => void): void };
  google?: { picker?: PickerNamespace };
}

let loading: Promise<PickerNamespace> | null = null;

function loadPicker(): Promise<PickerNamespace> {
  const w = window as unknown as GoogleWindow;
  if (w.google?.picker) return Promise.resolve(w.google.picker);
  loading ??= new Promise<PickerNamespace>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://apis.google.com/js/api.js';
    script.async = true;
    script.onerror = () => {
      loading = null;
      reject(new Error('picker_load_failed'));
    };
    script.onload = () => {
      w.gapi?.load('picker', () => {
        if (w.google?.picker) resolve(w.google.picker);
        else reject(new Error('picker_load_failed'));
      });
    };
    document.head.appendChild(script);
  });
  return loading;
}

/** Opens the picker on spreadsheets only; resolves null if the merchant closes it. */
export async function pickSpreadsheet(opts: { accessToken: string; apiKey: string; appId: string; locale: string; title: string }): Promise<PickerDoc | null> {
  const picker = await loadPicker();
  return new Promise((resolve) => {
    const view = new picker.DocsView(picker.ViewId.SPREADSHEETS);
    view.setMode(picker.DocsViewMode.LIST);
    view.setIncludeFolders(true);
    new picker.PickerBuilder()
      .setAppId(opts.appId)
      .setOAuthToken(opts.accessToken)
      .setDeveloperKey(opts.apiKey)
      .setLocale(opts.locale)
      .setTitle(opts.title)
      .addView(view)
      .setCallback((data) => {
        if (data.action === picker.Action.PICKED) {
          const doc = data.docs?.[0];
          resolve(doc ? { id: doc.id, name: doc.name } : null);
        } else if (data.action === picker.Action.CANCEL) resolve(null);
      })
      .build()
      .setVisible(true);
  });
}
