import type { Metadata } from "next";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";
import { ProgressiveBlur } from "@/components/ui/progressive-blur";
import { ObservationsClient } from "@/components/observations-client";
import { readContent } from "@/lib/content-store";
import { isAdminAuthenticated } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Observations",
  description:
    "Field notes, small realizations, and unfiltered thoughts logged by Vikas Acharya.",
  openGraph: {
    title: "Observations — Vikas Acharya",
    description:
      "Field notes, small realizations, and unfiltered thoughts logged by Vikas Acharya.",
  },
};

export default async function ObservationsPage() {
  const [allObservations, isAdmin] = await Promise.all([
    readContent("observations"),
    isAdminAuthenticated(),
  ]);

  // Never send private observations to non-admin clients
  const visibleObservations = isAdmin
    ? allObservations
    : allObservations.filter((item) => item.visibility === "public");

  return (
    <>
      <Navbar />
      <main className="mx-auto w-full max-w-xl px-5 pb-20 pt-8">
        <ObservationsClient observations={visibleObservations} isAdmin={isAdmin} />
      </main>

      <div className="mx-auto w-full max-w-xl px-5 pb-16">
        <Footer />
      </div>

      <ProgressiveBlur
        className="fixed bottom-0 left-0 right-0 z-30"
        position="bottom"
        height="80px"
      />
    </>
  );
}
