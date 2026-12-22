import UiSwitch from '@/components/UiSwitch'
import HomeV1 from '@/components/v1/Home'
import HomeV2 from '@/components/v2/Home'

export default function HomePage() {
  return <UiSwitch v1={<HomeV1 />} v2={<HomeV2 />} />
}
