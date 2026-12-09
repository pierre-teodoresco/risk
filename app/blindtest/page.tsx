import type { Metadata } from "next";
import Blindtest from "@/games/blindtest/ui/Blindtest";
import "@/games/blindtest/ui/blindtest.css";
export const metadata: Metadata = {
  title: "Blind test — Trois notes et tu l'as",
  description: "Blind test musical en ligne pour 1 à 8 joueurs : près de 400 tubes en 10 playlists, artiste et titre, temps de réaction. Gratuit et sans compte.",
};
export default function Page() { return <Blindtest />; }
