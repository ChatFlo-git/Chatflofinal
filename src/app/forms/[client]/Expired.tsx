"use client";

import { useState } from "react";
import { ownerMenu } from "@/content/yanthram/owner-menu";
import { strings, type Lang } from "@/content/yanthram/owner-form";
import { FormHeader } from "./owner/OwnerForm";

/** For a calendar or edit link that is too old, or whose machine was deleted. */
export function Expired({ brand, whatsapp, initialLang }: { brand: string; whatsapp: string; initialLang: Lang }) {
  const [lang, setLang] = useState(initialLang);
  return (
    <div lang={lang} className="min-h-screen bg-[#F7F4EE] pb-16 text-[#161616]">
      <FormHeader brand={brand} lang={lang} setLang={setLang} />
      <div className="mx-auto max-w-xl px-4 pt-10">
        <h1 className="text-xl font-bold">{ownerMenu[lang].expired}</h1>
        <a href={`https://wa.me/${whatsapp}?text=hi`} className="mt-6 flex min-h-14 items-center justify-center rounded-xl bg-[#F5B800] px-6 text-center text-lg font-bold">{strings[lang].back}</a>
      </div>
    </div>
  );
}
