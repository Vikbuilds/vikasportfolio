import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";
import { ProgressiveBlur } from "@/components/ui/progressive-blur";
import { FavoritesClient } from "@/components/favorites-client";
import { readContent } from "@/lib/content-store";

export const dynamic = "force-dynamic";

export default async function FavoritesPage() {
  const items = await readContent("favorites");

  return (
    <>
      <Navbar />
      <FavoritesClient items={items} />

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
