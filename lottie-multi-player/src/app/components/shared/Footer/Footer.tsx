import { memo } from "react";

interface FooterProps {
  text: string;
}

export const Footer = memo(function Footer({ text }: FooterProps) {
  return (
    <footer className="px-6 py-3 text-center border-t border-slate-200 bg-white">
      <p className="text-xs text-slate-400">{text}</p>
    </footer>
  );
});

export default Footer;
