import {
  defineConfig,
  minimal2023Preset as preset,
} from '@vite-pwa/assets-generator/config'

const background = '#D7FF3E'

export default defineConfig({
  preset: {
    ...preset,
    transparent: {
      ...preset.transparent,
      padding: 0,
      resizeOptions: { fit: 'contain', background },
    },
    maskable: {
      ...preset.maskable,
      resizeOptions: { fit: 'contain', background },
    },
    apple: {
      ...preset.apple,
      resizeOptions: { fit: 'contain', background },
    },
  },
  images: ['public/app-icon.svg'],
})
