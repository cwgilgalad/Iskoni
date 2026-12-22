// The site's own links with our hand work on today's words set back to drafts, for the tests about a verse without
// checked hand work: the course's chapters check the units of their verses as they are written, and those tests must
// not change with them. Not a spec: the specs import it.
import type { Page } from "@playwright/test";

/** Serves the site's own links file for a chapter ("MATT/6") with every hand-made unit a draft, without its check record. */
export const draftUnits = (page: Page, chapter: string) =>
  page.route(`**/data/treebank/links/${chapter}.json`, async (route) => {
    const body = await (await route.fetch()).json();
    for (const unit of body.units) {
      if (!("status" in unit)) continue;
      delete unit.checked;
      unit.status = "draft";
    }
    await route.fulfill({ json: body });
  });
