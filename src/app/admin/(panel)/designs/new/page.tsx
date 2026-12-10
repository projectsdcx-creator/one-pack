import Link from "next/link";
import { Suspense } from "react";
import { ActionForm, AdminCheckbox, AdminInput } from "@/components/admin/action-form";
import { t } from "@/content/strings";
import { createDesignAction } from "@/lib/admin/catalogue-actions";
import { requireAdmin } from "@/lib/admin/session";
import { db } from "@/lib/db";

export default function NewDesignPage() {
  return (
    <Suspense fallback={<p className="text-fg-muted">{t.admin.loading}</p>}>
      <NewDesign />
    </Suspense>
  );
}

async function NewDesign() {
  await requireAdmin();
  const copy = t.admin.designs;
  const [themes, garments] = await Promise.all([
    db.theme.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.garment.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, name: true, active: true } }),
  ]);

  return (
    <>
      <p>
        <Link href="/admin/designs" className="text-primary text-sm font-semibold underline">
          ← {copy.back}
        </Link>
      </p>
      <h1 className="mt-2 text-3xl">{copy.newTitle}</h1>
      <p className="text-fg-muted mt-2 max-w-prose text-sm">{copy.newIntro}</p>
      <ActionForm action={createDesignAction} submitLabel={copy.create} className="mt-6 max-w-xl">
        <AdminInput label={copy.titleField} name="title" required maxLength={120} />
        <label className="flex flex-col gap-1 text-sm font-semibold">
          {copy.theme}
          <select
            name="themeId"
            defaultValue=""
            className="rounded-control border-border-strong bg-surface h-10 border px-3 font-normal"
          >
            <option value="">{copy.noTheme}</option>
            {themes.map((th) => (
              <option key={th.id} value={th.id}>
                {th.name}
              </option>
            ))}
          </select>
        </label>
        <AdminInput label={copy.tags} name="tags" maxLength={600} />
        <input type="hidden" name="licensingNote" value="" />
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-semibold">{copy.chooseGarments}</legend>
          {garments.map((g) => (
            <AdminCheckbox
              key={g.id}
              label={g.name}
              name="garmentId"
              value={g.id}
              defaultChecked={g.active}
            />
          ))}
        </fieldset>
      </ActionForm>
    </>
  );
}
