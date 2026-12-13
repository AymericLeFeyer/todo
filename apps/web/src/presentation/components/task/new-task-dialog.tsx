import { useState } from 'react';
import { cx } from 'vibe-design';
import { Modal } from '@/presentation/components/kit/modal';
import { closeNewTaskDialog, useNewTaskDialog } from '@/presentation/hooks/use-new-task';
import { NewTaskForm } from './new-task-form';

/**
 * Fenêtre d’ajout du bureau, montée une seule fois à la racine : on écrit
 * directement dans la nouvelle tâche, et un bouton l’agrandit en plein écran
 * sans perdre la saisie.
 */
export function NewTaskDialog() {
  const { open, query, session } = useNewTaskDialog();
  const [expanded, setExpanded] = useState(false);
  const params = new URLSearchParams(query);
  const close = () => {
    closeNewTaskDialog();
    setExpanded(false);
  };

  return (
    <Modal
      open={open}
      onClose={close}
      label="Nouvelle tâche"
      description="Écris la tâche ; la date, la durée et les tags peuvent être saisis dans le texte."
      className={cx(expanded ? 'fixed inset-0 h-dvh max-w-none rounded-none' : 'max-w-2xl')}
    >
      {/* `key` : un nouveau formulaire à chaque ouverture, mais le même quand
          on bascule en plein écran (la saisie suit). */}
      <NewTaskForm
        key={session}
        variant={expanded ? 'full' : 'card'}
        initialDate={params.get('date')}
        initialTag={params.get('tag')}
        onClose={close}
        onToggleExpand={() => setExpanded((value) => !value)}
      />
    </Modal>
  );
}
