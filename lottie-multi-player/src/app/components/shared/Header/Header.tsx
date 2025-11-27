import { memo } from "react";

interface HeaderProps {
  title: string;
}

export const Header = memo(function Header({ title }: HeaderProps) {
  return (
    <header className="bg-gradient-to-r from-indigo-500 to-purple-600 px-6 py-3 shadow-lg">
      <div className="max-w-7xl mx-auto">
        <h1 className="text-xl font-bold text-white tracking-tight">{title}</h1>
      </div>
    </header>
  );
});

export default Header;
