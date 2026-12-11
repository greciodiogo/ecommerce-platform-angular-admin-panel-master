import { ActionReducer } from '@ngrx/store';
import { loginSuccess, logout } from './actions/auth.actions';

/** Fatias que sobrevivem: a sessão (o próprio login/logout trata dela) e as definições gerais */
const KEEP = ['auth', 'settings'];

/**
 * Ao entrar ou sair, os dados carregados voltam ao início: o utilizador seguinte (ex.: uma loja
 * depois de um admin no mesmo browser) nunca vê, nem por instantes, os dados do anterior.
 */
export function clearStateOnAuthChange(reducer: ActionReducer<any>): ActionReducer<any> {
  return (state, action) => {
    if (state && (action.type === loginSuccess.type || action.type === logout.type)) {
      const kept = Object.fromEntries(KEEP.filter((k) => k in state).map((k) => [k, state[k]]));
      return reducer(kept, action);
    }
    return reducer(state, action);
  };
}
