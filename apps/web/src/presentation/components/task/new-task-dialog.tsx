import { useState } from 'react';
import { closeNewTaskDialog, useNewTaskDialog } from '@/presentation/hooks/use-new-task';
import { cn } from '@/shared/lib/utils';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../ui/dialog';
import { NewTaskForm } from './new-task-form';

/**
 * Fenêtre d'ajout du bureau, montée une seule fois à la racine : on écrit
 * directement dans la nouvelle tâche, et un bouton l'agrandit en plein écran
 * sans perdre la saisie.
 */
export function NewTaskDialog() {
  const { open, query, session } = useNewTaskDialog();
  const [expanded, setExpanded] = useState(false);
  const params = new URLSearchParams(query);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          closeNewTaskDialog();
          setExpanded(false);
        }
      }}
    >
      <DialogContent
        showClose={false}
        className={cn(
          'overflow-hidden p-0',
          expanded
            ? 'left-0 top-0 h-dvh w-screen max-w-none translate-x-0 translate-y-0 rounded-none border-0'
            : 'max-w-2xl',
        )}
      >
        <DialogTitle className="sr-only">Nouvelle tâche</DialogTitle>
        <DialogDescription className="sr-only">
          Écris la tâche ; la date, la durée et les tags peuvent être saisis dans le texte.
        </DialogDescription>
        {/* `key` : un nouveau formulaire à chaque ouverture, mais le même quand
            on bascule en plein écran (la saisie suit). */}
        <NewTaskForm
          key={session}
          variant={expanded ? 'full' : 'card'}
          initialDate={params.get('date')}
          initialTag={params.get('tag')}
          onClose={() => {
            closeNewTaskDialog();
            setExpanded(false);
          }}
          onToggleExpand={() => setExpanded((value) => !value)}
        />
      </DialogContent>
    </Dialog>
  );
}
