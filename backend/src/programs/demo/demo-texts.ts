import type { LocalizedText } from '../domain/locales.js';

/**
 * Rules and Safe Harbor texts of the demo programs. The structure follows the CISA VDP
 * template and disclose.io, the conditions follow Kazakhstan's white-hat rules
 * (docs/research/t16-programs-safe-harbor.md, section 2). Sample text, not legal advice.
 */

export const DEMO_RULES: Required<LocalizedText> = {
  en: `## Guidelines
- Test only the assets listed as in scope. Everything else is not authorised.
- Use only accounts you created yourself or received from us.
- Stop as soon as you have confirmed a vulnerability. Do not go deeper than the proof needs.
- If you come across personal data, stop, do not save or share it, and tell us in the report.

## Prohibited
- Denial of service, load testing and any test that degrades the service.
- Social engineering, phishing and physical access.
- Copying, changing or deleting data that is not yours.
- Disclosure of a vulnerability before it is fixed.

## Reporting
- One vulnerability per report: affected asset, steps to reproduce, impact, proof.
- Report every vulnerability you find, and as soon as you find it.

## Rewards
- The reward depends on the asset tier and the severity, within the published range.
- For duplicates, only the first complete report is rewarded.`,
  ru: `## Правила
- Тестируйте только объекты из списка «в области действия». Всё остальное не разрешено.
- Используйте только учётные записи, которые вы создали сами или получили от нас.
- Остановитесь, как только подтвердили уязвимость. Не идите дальше, чем нужно для доказательства.
- Если вы увидели персональные данные, остановитесь, не сохраняйте и не передавайте их и сообщите об этом в отчёте.

## Запрещено
- Отказ в обслуживании, нагрузочное тестирование и любые проверки, ухудшающие работу сервиса.
- Социальная инженерия, фишинг и физический доступ.
- Копирование, изменение или удаление чужих данных.
- Раскрытие уязвимости до её устранения.

## Отчёт
- Одна уязвимость на отчёт: объект, шаги воспроизведения, последствия, доказательство.
- Сообщайте о каждой найденной уязвимости и сразу после её обнаружения.

## Вознаграждение
- Сумма зависит от уровня объекта и критичности уязвимости в пределах опубликованного диапазона.
- При дубликатах вознаграждается только первый полный отчёт.`,
  kk: `## Ережелер
- Тек қолданылу аясына кіретін нысандарды тексеріңіз. Қалғанының бәріне рұқсат жоқ.
- Тек өзіңіз ашқан немесе бізден алған тіркелгілерді пайдаланыңыз.
- Осалдықты растаған бойда тоқтаңыз. Дәлелге қажет шектен аспаңыз.
- Дербес деректерді көрсеңіз, тоқтаңыз, оларды сақтамаңыз және таратпаңыз, бұл туралы есепте жазыңыз.

## Тыйым салынады
- Қызмет көрсетуден бас тарту шабуылдары, жүктемелік тестілеу және қызмет жұмысын нашарлататын кез келген тексеру.
- Әлеуметтік инженерия, фишинг және физикалық қол жеткізу.
- Бөтен деректерді көшіру, өзгерту немесе жою.
- Осалдықты ол түзетілгенге дейін жария ету.

## Есеп
- Бір есепте бір осалдық: нысан, қайталау қадамдары, салдары, дәлелі.
- Табылған әр осалдық туралы оны тапқан бойда хабарлаңыз.

## Сыйақы
- Сома нысанның деңгейіне және осалдықтың қауіптілігіне байланысты, жарияланған аралықта белгіленеді.
- Қайталанған есептердің ішінде тек бірінші толық есепке сыйақы беріледі.`,
};

export const DEMO_SAFE_HARBOR: Required<LocalizedText> = {
  en: `## Authorisation
If you follow the rules of this program in good faith, we consider your research authorised, we will not start legal action against you for it, and we will not ask others to.

## What it covers
- Testing the assets listed as in scope, with the allowed methods, while the program is active.
- Accidental violations made in good faith, if you stop and report them at once.
- Limits in our terms of service that would forbid such research do not apply to it.

## What it does not cover
- Systems that belong to third parties. We can't give permission on their behalf.
- Actions that the program prohibits.

## If a third party takes action
If someone else takes legal action against you for research that followed these rules, we will confirm that it was authorised.

## Changes
Your acceptance applies to this version only. A new version needs a new acceptance.

This is a demo program: the organization and its systems do not exist.`,
  ru: `## Разрешение
Если вы добросовестно соблюдаете правила этой программы, мы считаем ваше исследование разрешённым, не будем преследовать вас за него по закону и не будем просить об этом других.

## Что входит
- Тестирование объектов из области действия разрешёнными методами, пока программа активна.
- Случайные добросовестные нарушения, если вы остановились и сразу сообщили о них.
- Ограничения наших условий использования, запрещающие такие исследования, на них не распространяются.

## Что не входит
- Системы третьих лиц. Мы не можем дать разрешение от их имени.
- Действия, запрещённые программой.

## Если претензии предъявит третья сторона
Если кто-то другой начнёт преследовать вас за исследование, проведённое по этим правилам, мы подтвердим, что оно было разрешено.

## Изменения
Ваше согласие действует только для этой версии. Новая версия требует нового согласия.

Это демонстрационная программа: организации и её систем не существует.`,
  kk: `## Рұқсат
Осы бағдарламаның ережелерін адал сақтасаңыз, біз зерттеуіңізді рұқсат етілген деп санаймыз, ол үшін сізді заң жолымен қудаламаймыз және басқалардан да мұны сұрамаймыз.

## Не кіреді
- Бағдарлама белсенді кезде қолданылу аясындағы нысандарды рұқсат етілген әдістермен тексеру.
- Адал ниетпен жасалған кездейсоқ бұзушылықтар, егер сіз тоқтап, бірден хабарласаңыз.
- Пайдалану шарттарымыздағы мұндай зерттеуге тыйым салатын шектеулер оған қолданылмайды.

## Не кірмейді
- Үшінші тұлғалардың жүйелері. Біз олардың атынан рұқсат бере алмаймыз.
- Бағдарлама тыйым салған әрекеттер.

## Үшінші тарап талап қойса
Осы ережелерге сай жүргізілген зерттеу үшін сізді басқа біреу қудаласа, біз оның рұқсат етілгенін растаймыз.

## Өзгерістер
Келісіміңіз тек осы нұсқаға қолданылады. Жаңа нұсқа жаңа келісімді қажет етеді.

Бұл демонстрациялық бағдарлама: ұйым да, оның жүйелері де жоқ.`,
};
