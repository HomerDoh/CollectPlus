import { useId } from 'react';

export interface BrandLogoProps {
  className?: string;
}

/**
 * CollectPlus 品牌标识（方案 A：Vault Stack + Action Orange Plus）。
 * 与 `src/public/icon/*.png` 及 `src/download/action-icon.ts` 共享同一几何与 Teal/Orange 配色体系。
 */
export function BrandLogo({ className = 'h-8 w-8 shrink-0' }: BrandLogoProps) {
  const gradientId = useId();

  return (
    <svg
      viewBox="0 0 128 128"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0F766E" />
          <stop offset="100%" stopColor="#0D9488" />
        </linearGradient>
      </defs>
      {/* Swiss Precision 4px 等效圆角底盘（32px 下 16/128 = 4px） */}
      <rect x="0" y="0" width="128" height="128" rx="16" fill={`url(#${gradientId})`} />
      {/* 后层叠层档案片 */}
      <rect
        x="24"
        y="25"
        width="46"
        height="11"
        rx="3.5"
        fill="#99F6E4"
        fillOpacity="0.65"
      />
      {/* 主体保险库档案盒（严格光学居中于 128×128，右上阶梯留白给行动橙 +） */}
      <path
        d="M22 48C22 43.58 25.58 40 30 40H62C66.42 40 70 43.58 70 48V52C70 56.42 73.58 60 78 60H98C102.42 60 106 63.58 106 68V94C106 99.52 101.52 104 96 104H32C26.48 104 22 99.52 22 94Z"
        fill="#FFFFFF"
      />
      {/* 保险库档案拉槽 */}
      <rect x="42" y="74" width="44" height="11" rx="5.5" fill="#0F766E" />
      {/* 行动橙 Plus */}
      <rect x="85.5" y="24" width="11" height="30" rx="2.8" fill="#FB923C" />
      <rect x="76" y="33.5" width="30" height="11" rx="2.8" fill="#FB923C" />
    </svg>
  );
}
