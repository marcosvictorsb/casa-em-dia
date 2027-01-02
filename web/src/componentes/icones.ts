// Material Symbols servidos localmente. Só os ícones importados aqui entram no app.
import home from '@material-symbols/svg-400/outlined/home.svg?raw'
import receipt_long from '@material-symbols/svg-400/outlined/receipt_long.svg?raw'
import calendar_month from '@material-symbols/svg-400/outlined/calendar_month.svg?raw'
import add from '@material-symbols/svg-400/outlined/add.svg?raw'
import add_card from '@material-symbols/svg-400/outlined/add_card.svg?raw'
import chevron_left from '@material-symbols/svg-400/outlined/chevron_left.svg?raw'
import chevron_right from '@material-symbols/svg-400/outlined/chevron_right.svg?raw'
import search from '@material-symbols/svg-400/outlined/search.svg?raw'
import close from '@material-symbols/svg-400/outlined/close.svg?raw'
import check from '@material-symbols/svg-400/outlined/check.svg?raw'
import edit from '@material-symbols/svg-400/outlined/edit.svg?raw'
import lixeira from '@material-symbols/svg-400/outlined/delete.svg?raw'
import arrow_forward from '@material-symbols/svg-400/outlined/arrow_forward.svg?raw'
import visibility from '@material-symbols/svg-400/outlined/visibility.svg?raw'
import visibility_off from '@material-symbols/svg-400/outlined/visibility_off.svg?raw'
import logout from '@material-symbols/svg-400/outlined/logout.svg?raw'
import lock from '@material-symbols/svg-400/outlined/lock.svg?raw'
import group from '@material-symbols/svg-400/outlined/group.svg?raw'
import balance from '@material-symbols/svg-400/outlined/balance.svg?raw'
import person from '@material-symbols/svg-400/outlined/person.svg?raw'
import tune from '@material-symbols/svg-400/outlined/tune.svg?raw'
import calculate from '@material-symbols/svg-400/outlined/calculate.svg?raw'
import credit_card from '@material-symbols/svg-400/outlined/credit_card.svg?raw'
import qr_code_2 from '@material-symbols/svg-400/outlined/qr_code_2.svg?raw'
import account_balance from '@material-symbols/svg-400/outlined/account_balance.svg?raw'
import payments from '@material-symbols/svg-400/outlined/payments.svg?raw'
import bolt from '@material-symbols/svg-400/outlined/bolt.svg?raw'
import shopping_cart from '@material-symbols/svg-400/outlined/shopping_cart.svg?raw'
import restaurant from '@material-symbols/svg-400/outlined/restaurant.svg?raw'
import directions_car from '@material-symbols/svg-400/outlined/directions_car.svg?raw'
import medication from '@material-symbols/svg-400/outlined/medication.svg?raw'
import shopping_bag from '@material-symbols/svg-400/outlined/shopping_bag.svg?raw'
import handyman from '@material-symbols/svg-400/outlined/handyman.svg?raw'
import category from '@material-symbols/svg-400/outlined/category.svg?raw'
import pause_circle from '@material-symbols/svg-400/outlined/pause_circle.svg?raw'
import play_circle from '@material-symbols/svg-400/outlined/play_circle.svg?raw'
import check_circle from '@material-symbols/svg-400/outlined/check_circle.svg?raw'
import dashboard from '@material-symbols/svg-400/outlined/dashboard.svg?raw'
import swap_horiz from '@material-symbols/svg-400/outlined/swap_horiz.svg?raw'
import settings from '@material-symbols/svg-400/outlined/settings.svg?raw'
import schedule from '@material-symbols/svg-400/outlined/schedule.svg?raw'
import info from '@material-symbols/svg-400/outlined/info.svg?raw'
import upload_file from '@material-symbols/svg-400/outlined/upload_file.svg?raw'
import arrow_back from '@material-symbols/svg-400/outlined/arrow_back.svg?raw'

import more_horiz from '@material-symbols/svg-400/outlined/more_horiz.svg?raw'
import filter_list from '@material-symbols/svg-400/outlined/filter_list.svg?raw'
import checklist from '@material-symbols/svg-400/outlined/checklist.svg?raw'
import link from '@material-symbols/svg-400/outlined/link.svg?raw'
import event_repeat from '@material-symbols/svg-400/outlined/event_repeat.svg?raw'
import bar_chart from '@material-symbols/svg-400/outlined/bar_chart.svg?raw'

const desenho = (svg: string) => / d="([^"]+)"/.exec(svg)![1]!

const arquivos = {
  home,
  receipt_long,
  calendar_month,
  add,
  add_card,
  chevron_left,
  chevron_right,
  search,
  close,
  check,
  edit,
  delete: lixeira,
  arrow_forward,
  visibility,
  visibility_off,
  logout,
  lock,
  group,
  balance,
  person,
  tune,
  calculate,
  credit_card,
  qr_code_2,
  account_balance,
  payments,
  bolt,
  shopping_cart,
  restaurant,
  directions_car,
  medication,
  shopping_bag,
  handyman,
  category,
  pause_circle,
  play_circle,
  check_circle,
  dashboard,
  swap_horiz,
  settings,
  schedule,
  info,
  upload_file,
  arrow_back,
  more_horiz,
  filter_list,
  checklist,
  event_repeat,
  link,
  bar_chart,
}

export type NomeDoIcone = keyof typeof arquivos

export const ICONES = Object.fromEntries(
  Object.entries(arquivos).map(([nome, svg]) => [nome, desenho(svg)]),
) as Record<NomeDoIcone, string>
