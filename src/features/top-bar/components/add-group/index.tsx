import { useSetAtom } from 'jotai';
import { Group } from 'lucide-react';
import Button from '@/components/ui/button';
import Icon from '@/components/ui/icon';
import { addGroupActionAtom } from '@/stores/diagram';
import { showToastAtom } from '@/stores/toast';

export default function AddGroup() {
  const addGroup = useSetAtom(addGroupActionAtom);
  const showToast = useSetAtom(showToastAtom);

  const handleClick = () => {
    addGroup();
    showToast('Group added');
  };

  return (
    <Button onClick={handleClick}>
      <Icon icon={Group} />
      Group
    </Button>
  );
}
