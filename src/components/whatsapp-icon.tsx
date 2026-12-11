import Svg, { Path } from 'react-native-svg';

type WhatsAppIconProps = {
  size?: number;
  color?: string;
};

/** Ícone de WhatsApp independente dos símbolos nativos, para manter a mesma marca em iOS e Android. */
export function WhatsAppIcon({ size = 24, color = '#25D366' }: WhatsAppIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" accessibilityElementsHidden>
      <Path
        fill={color}
        d="M12 2a10 10 0 0 0-8.54 15.2L2 22l4.95-1.4A10 10 0 1 0 12 2Zm0 18.18a8.16 8.16 0 0 1-4.16-1.14l-.3-.18-2.94.83.86-2.85-.2-.3A8.18 8.18 0 1 1 12 20.18Z"
      />
      <Path
        fill="#fff"
        d="M16.67 14.42c-.25-.12-1.45-.71-1.68-.79-.22-.08-.39-.12-.55.12-.16.23-.63.78-.77.94-.14.16-.29.18-.53.06a6.7 6.7 0 0 1-1.97-1.21 7.38 7.38 0 0 1-1.36-1.7c-.14-.25 0-.38.1-.5.1-.1.23-.28.34-.41.11-.14.15-.24.22-.4.08-.16.04-.3-.02-.42-.06-.12-.55-1.31-.75-1.79-.2-.47-.4-.4-.55-.4h-.47c-.16 0-.42.06-.64.3-.22.23-.84.81-.84 1.97s.86 2.28.98 2.44c.12.16 1.69 2.56 4.1 3.59.57.25 1.02.39 1.36.5.57.18 1.09.16 1.5.1.46-.07 1.45-.59 1.66-1.16.2-.57.2-1.06.14-1.16-.06-.1-.22-.16-.47-.28Z"
      />
    </Svg>
  );
}
