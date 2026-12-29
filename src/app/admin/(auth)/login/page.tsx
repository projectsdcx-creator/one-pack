import { connection } from "next/server";
import { Suspense } from "react";
import { LoginForm } from "@/components/admin/auth-forms";
import { Alert } from "@/components/ui/alert";
import { t } from "@/content/strings";
import { twoFactorRequired } from "@/lib/admin/two-factor";

export default function LoginPage({ searchParams }: PageProps<"/admin/login">) {
  return (
    <>
      <h1 className="text-3xl">{t.admin.login.title}</h1>
      <Suspense>
        <Enrolled searchParams={searchParams} />
      </Suspense>
      <Suspense>
        <Form />
      </Suspense>
    </>
  );
}

async function Enrolled({ searchParams }: { searchParams: PageProps<"/admin/login">["searchParams"] }) {
  return (await searchParams).enrolled ? <Alert tone="success">{t.admin.login.enrolled}</Alert> : null;
}

/** Reads the environment at request time (staging may not require the code). */
async function Form() {
  await connection();
  const codeRequired = twoFactorRequired();
  return (
    <>
      {!codeRequired && <Alert tone="info">{t.admin.login.noCode}</Alert>}
      <LoginForm codeRequired={codeRequired} />
    </>
  );
}
