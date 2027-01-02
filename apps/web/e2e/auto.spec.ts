import { expect, test, type Page } from "@playwright/test";

const title = (page: Page) => page.getByRole("heading", { name: "Mi Auto en CarPlay" });

/* Esperar el control del Service Worker en vez de recargar: la app de juegos puede recargarse sola al activarse. */
const controlled = (page: Page) => page.waitForFunction(() => navigator.serviceWorker.controller !== null);

/** PNG con un rectángulo sobre fondo transparente (o a pantalla completa). */
async function png(page: Page, transparent: boolean): Promise<Buffer> {
  const dataUrl = await page.evaluate((clear) => {
    const canvas = document.createElement("canvas");
    canvas.width = 400;
    canvas.height = 300;
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#c00";
    if (clear) context.fillRect(100, 100, 200, 100);
    else context.fillRect(0, 0, 400, 300);
    return canvas.toDataURL("image/png");
  }, transparent);
  return Buffer.from(dataUrl.split(",")[1]!, "base64");
}

test("carga como página aparte, aun con el Service Worker de los juegos activo, y recuerda el nombre", async ({
  context,
}) => {
  const games = await context.newPage();
  await games.goto("./");
  await controlled(games);
  /* En otra pestaña: una recarga de la app de juegos no puede interrumpir esta navegación. */
  const page = await context.newPage();

  await page.goto("./auto/");
  await expect(title(page)).toBeVisible();

  await page.getByLabel("Vehículo").selectOption("mg5");
  await expect(page.getByLabel("Nombre en la tarjeta")).toHaveValue("MG5");
  await page.getByLabel("Nombre en la tarjeta").fill("Mi MG");
  await page.reload();
  await expect(page.getByLabel("Nombre en la tarjeta")).toHaveValue("Mi MG");
});

test("distingue un recorte de una foto normal", async ({ page }) => {
  await page.goto("./auto/");
  for (const [transparent, message] of [
    [true, "Recorte listo."],
    [false, "Foto lista."],
  ] as const) {
    const buffer = await png(page, transparent);
    await page.getByLabel("Foto de tu auto").setInputFiles({ name: "auto.png", mimeType: "image/png", buffer });
    await expect(page.getByRole("status")).toHaveText(message);
  }
  await page.reload();
  await expect(page.getByLabel("Acercar")).toBeVisible();
});

test("permite agregar y quitar autos propios", async ({ page }) => {
  await page.goto("./auto/");
  await expect(page.getByRole("button", { name: "Quitar este auto" })).toBeHidden();

  page.once("dialog", (dialog) => dialog.accept("Nissan Versa"));
  await page.getByRole("button", { name: "Agregar otro auto" }).click();
  await expect(page.getByLabel("Nombre en la tarjeta")).toHaveValue("Nissan Versa");
  await page.reload();
  await expect(page.getByLabel("Nombre en la tarjeta")).toHaveValue("Nissan Versa");

  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Quitar este auto" }).click();
  await expect(page.getByLabel("Vehículo").locator("option")).toHaveCount(4);
});

test("abre sin internet", async ({ page, context }) => {
  await page.goto("./auto/");
  await controlled(page);
  await context.setOffline(true);
  await page.reload();
  await expect(title(page)).toBeVisible();
  await expect(page.getByLabel("Vehículo").locator("option")).toHaveCount(4);
});
