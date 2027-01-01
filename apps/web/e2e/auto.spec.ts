import { expect, test } from "@playwright/test";

test("Mi Auto carga como página aparte, aun con el Service Worker activo, y recuerda el nombre", async ({ page }) => {
  await page.goto("./");
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await page.reload();

  await page.goto("./auto/");
  await expect(page.getByRole("heading", { name: "Mi Auto en CarPlay" })).toBeVisible();

  await page.getByLabel("Vehículo").selectOption("mg5");
  await expect(page.getByLabel("Nombre en la tarjeta")).toHaveValue("MG5");
  await page.getByLabel("Nombre en la tarjeta").fill("Mi MG");
  await page.reload();
  await expect(page.getByLabel("Nombre en la tarjeta")).toHaveValue("Mi MG");
});
