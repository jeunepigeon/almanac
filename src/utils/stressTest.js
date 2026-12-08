// 1.103 : séquence de test jouée par l'app elle-même.
//
// Pourquoi : jusqu'ici chaque enregistrement était joué à la main, jamais deux fois au même
// rythme ni dans le même ordre. Impossible de dire si 160 ms au lieu de 175 était un progrès
// ou du bruit. Ici la séquence est identique à chaque exécution, donc les chiffres de deux
// versions se comparent vraiment.
//
// Ce que ça ne fait pas : de vrais gestes tactiles. Un lancer de doigt sur le calendrier,
// avec son inertie et ses montages de mois en rafale, ne peut pas être simulé d'ici. Ce test
// couvre les écritures, l'ouverture d'une substance et les changements d'onglet — c'est-à-dire
// tout ce qu'on a mesuré jusqu'à présent.
import { useStore } from '../store';
import { demarrer, arreter, marquer, enregistrementEnCours } from './perfLog';

const pause = (ms) => new Promise((r) => setTimeout(r, ms));

export async function lancerStressTest() {
  if (enregistrementEnCours()) return 'un enregistrement est déjà en cours';
  const st = useStore.getState();
  const sub = st.substances?.[0];
  if (!sub) return 'aucune substance pour jouer le test';

  useStore.getState().setStressEnCours(true);
  demarrer();
  try {
    marquer('STRESS : début de la séquence');
    await pause(1500);

    marquer('STRESS : création');
    const cree = await useStore.getState().createConsumption({
      substanceId: sub.id,
      timestamp: Date.now(),
      dosage: null,
      notes: 'stress test',
      kineticId: null,
    });
    await pause(2000);

    marquer('STRESS : modification');
    await useStore.getState().updateConsumption(cree.id, sub.id, {
      timestamp: cree.timestamp - 3600000,
      dosage: 1,
      notes: 'stress test modifié',
      kineticId: null,
    });
    await pause(2000);

    marquer('STRESS : suppression');
    await useStore.getState().deleteConsumption(cree.id, sub.id);
    await pause(2000);

    marquer('STRESS : ouverture d\'une substance');
    useStore.getState().openSubstance(sub.id);
    await pause(2500);

    marquer('STRESS : onglet cinétique');
    useStore.getState().openSubstance(sub.id, { tab: 'kinetics' });
    await pause(2500);

    marquer('STRESS : fin de la séquence');
  } catch (e) {
    marquer(`STRESS : interrompu — ${e?.message || e}`);
  }
  await pause(500);
  arreter('fin du stress test');
  useStore.getState().setStressEnCours(false);
  return null;
}
