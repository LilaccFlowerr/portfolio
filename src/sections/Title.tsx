import { DissolveText } from '@/components/dithercn/dissolve-text'

/** A section heading that settles out of its dots once, on first sight. */
export const Title = (props: { children: string }) => (
  <DissolveText as="h2" class="title" by="line" duration={900} cell={3}>
    {props.children}
  </DissolveText>
)
