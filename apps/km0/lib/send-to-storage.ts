export function sendToStorage(
  url: string,
  fields: Record<string, string>,
  file: File,
  progress: (percent: number) => void,
) {
  return new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest(),
      body = new FormData();
    Object.entries(fields).forEach(([name, value]) => body.append(name, value));
    body.append("file", file);
    request.open("POST", url);
    request.timeout = 90_000;
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) progress(Math.floor((event.loaded / event.total) * 100));
    };
    request.onload = () => (request.status >= 200 && request.status < 300 ? resolve() : reject(new Error()));
    request.onerror = request.ontimeout = () => reject(new Error());
    request.send(body);
  });
}
