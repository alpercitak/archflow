import { useSetAtom } from 'jotai';
import { Maximize } from 'lucide-react';
import Button from '@/components/ui/button';
import Icon from '@/components/ui/icon';
import { fitViewActionAtom } from '@/stores/canvas';

export default function FitView() {
  const fitView = useSetAtom(fitViewActionAtom);
  return (
    <Button onClick={() => fitView()}>
      <Icon icon={Maximize} />
      Fit view
    </Button>
  );
}
