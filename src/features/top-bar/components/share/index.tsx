import { Share2 } from 'lucide-react';
import Button from '@/components/ui/button';
import Icon from '@/components/ui/icon';
import { useShare } from '@/hooks/share';

export default function Share() {
  const share = useShare();
  return (
    <Button onClick={share}>
      <Icon icon={Share2} />
      Share
    </Button>
  );
}
