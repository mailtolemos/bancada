import Image from "next/image";
export function LogoIcon({ size = 36 }: { size?: number }) {
  return <Image alt="" src="/icons/icon-192.png" width={size} height={size} style={{borderRadius:"23%"}} unoptimized />;
}

export function Wordmark({ tagline, className = "" }: { tagline?: string; className?: string }) {
  return (
    <span className={`flex items-baseline font-black lowercase tracking-tight ${className}`}>
      <span>bancada</span>

      {tagline && (
        <span className="ml-2.5 hidden max-w-56 truncate text-xs font-medium normal-case tracking-normal text-neutral-400 xl:inline">
          {tagline}
        </span>
      )}
    </span>
  );
}
