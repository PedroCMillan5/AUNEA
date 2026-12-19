# Que sabe hacer AUNEA Internal, y como se llama a cada cosa

> Generado con `node tools/aunea-funciones.cjs`. No se edita a mano.

Las **477 funciones** de `3_SYSTEM/frontend/domain/`, que es donde vive la logica
de negocio. La columna «efecto» sale de leer el cuerpo de cada funcion, no de su nombre:
«solo lee» significa que no toca el expediente.

| Area | Fichero | Funciones |
|---|---|---|
| CRM · Empresas | `domain/company.js` | 19 |
| CRM · Contactos | `domain/contact.js` | 16 |
| CRM · Interacciones | `domain/interaction.js` | 9 |
| CRM · Oportunidades | `domain/opportunity.js` | 10 |
| Expediente y ciclo de vida | `domain/engagement.js` | 18 |
| Proceso AS-IS | `domain/process.js` | 91 |
| Proceso · confirmación de capas | `domain/process-lifecycle.js` | 8 |
| Proceso · retirada de pasos y fricciones | `domain/process-supersede.js` | 2 |
| Proceso · integridad del grafo | `domain/process-integrity.js` | 6 |
| Proceso · coherencia de la captura | `domain/process-consistency.js` | 8 |
| Proceso · acceso del editor | `domain/process-editor-lease.js` | 12 |
| Proceso · sugerencias | `domain/process-suggestions.js` | 23 |
| Riesgos | `domain/risk.js` | 11 |
| Economia | `domain/economics.js` | 27 |
| Suficiencia de la captura | `domain/completion.js` | 8 |
| No-Reask · no repreguntar | `domain/no-reask.js` | 51 |
| Snapshot confirmado | `domain/session-snapshot.js` | 10 |
| Banco de trabajo del analisis | `domain/analysis-workbench.js` | 20 |
| TO-BE | `domain/tobe-model.js` | 24 |
| TO-BE · transacciones | `domain/tobe-transactions.js` | 25 |
| IA interna | `domain/internal-ai-pilot.js` | 45 |
| IA · calidad global | `domain/internal-ai-global-quality.js` | 1 |
| Revision humana | `domain/output-review.js` | 13 |
| Contexto de resultados | `domain/result-context.js` | 3 |
| Proyecto y resultados reales | `domain/project.js` | 17 |

## CRM · Empresas

`3_SYSTEM/frontend/domain/company.js`

| Llamada | Efecto | Linea |
|---|---|---|
| `companySectorLabel(value)` | solo lee | 22 |
| `companySectorOptions()` | solo lee | 29 |
| `companySizeBand(company)` | solo lee | 32 |
| `companyStatusLabel(status)` | solo lee | 37 |
| `companyStatusOptions()` | solo lee | 40 |
| `companyStatusClass(status)` | solo lee | 43 |
| `companyCounters(companyId)` | solo lee | 46 |
| `currentAuneaOwnerName()` | solo lee | 56 |
| `companySelectControl(id,label,options,current,placeholder='Sin indicar',help='')` | solo lee | 62 |
| `companyEmployeeRangeValue(count)` | solo lee | 74 |
| `companyFormBody(co = {})` | solo lee | 84 |
| `readCompanyForm()` | solo lee | 101 |
| `addCompany()` | solo lee | 125 |
| `editCompany(companyId)` | marca el expediente como cambiado | 136 |
| `archiveCompany(companyId)` | solo lee | 148 |
| `migrateCompaniesToCrmRecord(companies)` | solo lee | 158 |
| `crmStudyRecords(source,e,projects)` | solo lee | 183 |
| `validateStudyCRM(e,{companies,contacts,opportunities,interactions,projects})` | solo lee | 194 |
| `crmStudyReferences(e,snapshot)` | solo lee | 204 |

**AUNEA-FE-CRM-COMPANY-010** — PURPOSE: Own the Company record: the CRM fields the approved Empresas reference makes visible, the INPUTS: state.companies plus REF_INDUSTRY_CNAE25 and the canonical Company context catalogues. OUTPUTS: Company records and derived projections used across CRM, PG01 and deliverables.

Cubre: `companySectorLabel`, `companySectorOptions`, `companySizeBand`, `companyStatusLabel`, `companyStatusOptions`, `companyStatusClass`, `companyCounters`, `currentAuneaOwnerName`, `companySelectControl`, `companyEmployeeRangeValue`, `companyFormBody`, `readCompanyForm`, `addCompany`, `editCompany`, `archiveCompany`, `migrateCompaniesToCrmRecord`

**AUNEA-FE-CRM-LINKS-615** — SIDE_EFFECTS: none. CHANGE_RISK: HIGH.

Cubre: `crmStudyRecords`, `validateStudyCRM`, `crmStudyReferences`

## CRM · Contactos

`3_SYSTEM/frontend/domain/contact.js`

| Llamada | Efecto | Linea |
|---|---|---|
| `contactFullName(ct)` | solo lee | 22 |
| `contactsOfCompany(companyId)` | solo lee | 27 |
| `isPrimaryContact(ct)` | solo lee | 31 |
| `setPrimaryContact(companyId, contactId)` | marca el expediente como cambiado | 36 |
| `contactInteractions(contactId)` | solo lee | 49 |
| `lastInteractionOf(contactId)` | marca el expediente como cambiado | 54 |
| `inactivateContact(contactId)` | solo lee | 57 |
| `reactivateContact(contactId)` | solo lee | 67 |
| `contactSelectControl(id,label,options,current,placeholder='Sin indicar',help='')` | solo lee | 76 |
| `contactRoleOptions(current='')` | solo lee | 81 |
| `contactFormBody(ct = {})` | solo lee | 87 |
| `readContactForm()` | solo lee | 100 |
| `addContact(options={})` | solo lee | 123 |
| `addContactForEngagementField(fieldId='DF007')` | solo lee | 139 |
| `editContact(contactId)` | solo lee | 151 |
| `migrateContactsToCurrentContract(contacts)` | solo lee | 176 |

**AUNEA-FE-CRM-CONTACT-010** — PURPOSE: Own the Contact record: the exact field set DEC-061 closes, the Company-owned "principal" INPUTS: state.contacts, state.companies, state.interactions and the canonical reference catalogues. OUTPUTS: Contact records, the Company.primaryContactId relation and derived projections. SIDE_EFFECTS: state mutation and audit entries.

Cubre: `contactFullName`, `contactsOfCompany`, `isPrimaryContact`, `setPrimaryContact`, `contactInteractions`, `lastInteractionOf`, `inactivateContact`, `reactivateContact`, `contactSelectControl`, `contactRoleOptions`, `contactFormBody`, `readContactForm`, `addContact`, `addContactForEngagementField`, `editContact`, `migrateContactsToCurrentContract`

## CRM · Interacciones

`3_SYSTEM/frontend/domain/interaction.js`

| Llamada | Efecto | Linea |
|---|---|---|
| `interactionsOf(companyId)` | solo lee | 21 |
| `allInteractionsSorted()` | solo lee | 26 |
| `pendingFollowUp(scope = {})` | solo lee | 31 |
| `interactionFormBody(it = {})` | solo lee | 40 |
| `readInteractionForm()` | solo lee | 62 |
| `addInteraction(seed={})` | solo lee | 74 |
| `editInteraction(interactionId)` | marca el expediente como cambiado | 86 |
| `rebindInteractionCompany()` | solo lee | 98 |
| `deleteInteraction(interactionId)` | solo lee | 108 |

**AUNEA-FE-CRM-INTERACTION-010** — PURPOSE: Own each relationship event and the next follow-up it schedules. Company, Contact and INPUTS: state.interactions, state.companies, state.contacts, state.opportunities, state.engagements. OUTPUTS: Interaction records and the timeline/last-interaction/next-follow-up projections. SIDE_EFFECTS: state mutation and audit entries.

Cubre: `interactionsOf`, `allInteractionsSorted`, `pendingFollowUp`, `interactionFormBody`, `readInteractionForm`, `addInteraction`, `editInteraction`, `rebindInteractionCompany`, `deleteInteraction`

## CRM · Oportunidades

`3_SYSTEM/frontend/domain/opportunity.js`

| Llamada | Efecto | Linea |
|---|---|---|
| `opportunitiesOf(companyId)` | solo lee | 21 |
| `isOpportunityOpen(o)` | solo lee | 22 |
| `opportunityStageClass(stage)` | solo lee | 23 |
| `engagementsOfOpportunity(opportunityId)` | solo lee | 27 |
| `opportunityFormBody(o = {})` | solo lee | 29 |
| `readOpportunityForm()` | solo lee | 47 |
| `addOpportunity()` | marca el expediente como cambiado · anade al expediente | 55 |
| `editOpportunity(opportunityId)` | marca el expediente como cambiado | 65 |
| `closeOpportunity(opportunityId, stage)` | solo lee | 76 |
| `createStudyFromOpportunity(opportunityId)` | solo lee | 86 |

**AUNEA-FE-CRM-OPPORTUNITY-010** — PURPOSE: Own the commercial case and its pipeline state, separate from the person. Company and INPUTS: state.opportunities, state.companies, state.contacts, state.engagements. OUTPUTS: Opportunity records and the origin link consumed by Engagement. SIDE_EFFECTS: state mutation and audit entries.

Cubre: `opportunitiesOf`, `isOpportunityOpen`, `opportunityStageClass`, `engagementsOfOpportunity`, `opportunityFormBody`, `readOpportunityForm`, `addOpportunity`, `editOpportunity`, `closeOpportunity`, `createStudyFromOpportunity`

## Expediente y ciclo de vida

`3_SYSTEM/frontend/domain/engagement.js`

| Llamada | Efecto | Linea |
|---|---|---|
| `engagementStatus(e)` | solo lee | 29 |
| `engagementStageIndex(e)` | solo lee | 34 |
| `nextEngagementStatus(e)` | solo lee | 35 |
| `canAdvanceEngagement(e, to)` | marca el expediente como cambiado | 41 |
| `setEngagementStatus(e, to, reason = '')` | marca el expediente como cambiado | 42 |
| `advanceEngagementTo(e, to, reason = '')` | solo lee | 54 |
| `engagementAtLeast(e, status)` | solo lee | 57 |
| `deepFreeze(o)` | solo lee | 70 |
| `frozenCopy(v)` | solo lee | 77 |
| `migrateLegacyPrematureClosures(engagements=[])` | solo lee | 78 |
| `buildConfirmedSnapshot(e)` | solo lee | 106 |
| `snapshotFingerprint(snap)` | anade al expediente | 150 |
| `sealConfirmedSnapshot(e, reason = 'AS-IS confirmado en PG09')` | solo lee | 156 |
| `confirmedSnapshot(e)` | solo lee | 172 |
| `hasConfirmedSnapshot(e)` | solo lee | 178 |
| `engagementOfRecord(e)` | solo lee | 183 |
| `studyReferences(e,snapshot)` | solo lee | 201 |
| `migrateEngagementsToLifecycle(list = state.engagements)` | solo lee | 208 |

**AUNEA-FE-ENG-LIFECYCLE-010** — PURPOSE: Own the Engagement's governed lifecycle and the confirmed AS-IS snapshot that PG09 seals. INPUTS: state.engagements plus the Company/Contact masters they reference. OUTPUTS: lifecycle transitions and the immutable confirmed snapshot consumed from PG10 onwards.

Cubre: `engagementStatus`, `engagementStageIndex`, `nextEngagementStatus`, `canAdvanceEngagement`, `setEngagementStatus`, `advanceEngagementTo`, `engagementAtLeast`, `deepFreeze`, `frozenCopy`, `migrateLegacyPrematureClosures`, `buildConfirmedSnapshot`, `snapshotFingerprint`, `sealConfirmedSnapshot`, `confirmedSnapshot`, `hasConfirmedSnapshot`, `engagementOfRecord`, `studyReferences`, `migrateEngagementsToLifecycle`

## Proceso AS-IS

`3_SYSTEM/frontend/domain/process.js`

| Llamada | Efecto | Linea |
|---|---|---|
| `minutesFrom(value,unit='min')` | solo lee | 9 |
| `displayDuration(minutes,unit='min')` | solo lee | 13 |
| `stepMeta(s)` | solo lee | 16 |
| `frictionMeta(f)` | solo lee | 17 |
| `migrateProcessCaptureIntegrity(engagements=[])` | solo lee | 18 |
| `painForFriction(type)` | solo lee | 38 |
| `processLayerState(e)` | solo lee | 39 |
| `processLayerKeySafe(tab)` | solo lee | 40 |
| `invalidateProcessLayersSafe(e,from='map')` | solo lee | 41 |
| `selectedHtml(id,opts,selected,{detailId='',detailValue='',detailPlaceholder='Especifica la opción',wrapped=false,preferredValues=[],choiceOrigin=null}={})` | solo lee | 42 |
| `catalogOtherOption(opts)` | solo lee | 50 |
| `selectedOtherMissingDetail(opts,selected,detail)` | solo lee | 51 |
| `processRefIncludes(values,id)` | solo lee | 56 |
| `processRefWithout(values,id)` | solo lee | 60 |
| `processDecisionStep(s)` | anade al expediente | 65 |
| `processBranchStructure(e,steps=activeSteps(e)` | solo lee | 77 |
| `processStepInsideBranch(e,stepId)` | solo lee | 109 |
| `auneaDropdownControl(id,opts,value='',placeholder='Selecciona…',extra='')` | solo lee | 114 |
| `processContextValues(e,setId,{linkFromStepId=null}={})` | anade al expediente | 119 |
| `datalistControl(id,setId,value,placeholder,preferredValues=[])` | solo lee | 131 |
| `resolveCatalogInput(el)` | solo lee | 146 |
| `bindProcessDropdownDelegation()` | solo lee | 147 |
| `processTimeAnswerContext(raw)` | solo lee | 189 |
| `processDurationContext(raw)` | solo lee | 207 |
| `processDeclaredCycleContext(e)` | solo lee | 213 |
| `processDeclaredSlaContext(e)` | solo lee | 214 |
| `processTimeShareHtml(e,id,minutes,{conditional=false}={})` | solo lee | 215 |
| `refreshProcessTimeShare(id)` | solo lee | 223 |
| `bindProcessTimeShares()` | solo lee | 230 |
| `timeControl(id,minutes,unit='min',allowSpecial=false)` | solo lee | 236 |
| `appliesControl(s)` | solo lee | 240 |
| `bindProcessAppliesControl()` | solo lee | 250 |
| `decisionDestinationOptions(e,s)` | solo lee | 263 |
| `blankDecisionDestination()` | solo lee | 264 |
| `exceptionControl(s,e)` | solo lee | 265 |
| `stepOwnerEditSignature(raw)` | solo lee | 278 |
| `restoreStepCommitFailure(e,before,dirtyBefore,auditBefore)` | marca el expediente como cambiado · anade al expediente | 305 |
| `openStepModal(stepId=null,linkFromStepId=null,preset=null)` | solo lee | 312 |
| `frictionNumberControl(id,obj,kind='number')` | solo lee | 445 |
| `bindFrictionFrequencyControl(id='fr_frequency')` | solo lee | 459 |
| `syncFrictionTimeOwnerOptions()` | solo lee | 472 |
| `reviewPainCandidates()` | solo lee | 486 |
| `openFrictionModal(frId=null,preselectedSteps=[],candidate=null)` | solo lee | 533 |
| `addMultipleSteps()` | solo lee | 585 |
| `removeStepFromFlow(stepId)` | solo lee | 596 |
| `relinkNormalFlow(e)` | solo lee | 612 |
| `moveStep(stepId,direction)` | solo lee | 618 |
| `reorderStepBefore(stepId,targetId)` | solo lee | 626 |
| `decisionCriteriaPresetFromScope(e)` | solo lee | 634 |
| `addDecisionStep()` | solo lee | 638 |
| `stepOrderDiscrepancies()` | solo lee | 643 |
| `processBoundaryValue(e,fid,fallback,secondaryFid='')` | solo lee | 646 |
| `processDraftStep(data={},templateMeta=null)` | solo lee | 652 |
| `instantiateValidatedCase(templateId)` | solo lee | 655 |
| `openProcessTemplatePicker()` | solo lee | 663 |
| `openStepTemplatePicker()` | solo lee | 670 |
| `flowBoundaryNode(kind,label)` | solo lee | 672 |
| `flowIntermediateNodes(e,steps,fr,tab='cliente')` | solo lee | 676 |
| `processGraphData(e,steps)` | solo lee | 705 |
| `processNodeIconName(s)` | solo lee | 797 |
| `processNodeIconSvg(name)` | solo lee | 813 |
| `graphNodeCard(e,s,i,fr,tab='cliente',readonly=false)` | solo lee | 831 |
| `processGraphHtml(e,steps,fr,start,finish,tab='cliente',readonly=false)` | solo lee | 880 |
| `drawProcessGraph(boardOverride=null)` | solo lee | 904 |
| `clientLayerBody(e,steps,fr,tab)` | solo lee | 1047 |
| `clientProcessView(e,steps,fr,tab='cliente')` | solo lee | 1055 |
| `stepsEditor(e,steps,fr)` | solo lee | 1086 |
| `frictionsEditor(e,steps,fr)` | solo lee | 1099 |
| `asisOverview(e,steps,fr)` | solo lee | 1107 |
| `asisTemporalRequest(e)` | solo lee | 1134 |
| `asisTemporalMinutes(v)` | solo lee | 1137 |
| `asisTemporalBarContent(output)` | solo lee | 1140 |
| `asisTemporalBar(e)` | solo lee | 1172 |
| `bindAsisTemporalBars()` | solo lee | 1181 |
| `asisDemandBaseline(e)` | solo lee | 1218 |
| `asisParticipantContext(e)` | solo lee | 1277 |
| `asisVariantCandidates(e)` | anade al expediente | 1283 |
| `asisMapPage(e,steps,fr)` | solo lee | 1297 |
| `asIsComplementarySignals(e)` | solo lee | 1310 |
| `layerCanonicalQuestions(e,stageId)` | solo lee | 1330 |
| `processPage()` | solo lee | 1373 |
| `impactLayerReviewSummary(e,integrity=[])` | solo lee | 1385 |
| `asisLayerConfirmBar(layer,done,integrity=[])` | solo lee | 1398 |
| `consultantLayerPage(title,intro,body,layer,stageId,{questionsFirst=false}={})` | solo lee | 1409 |
| `pg05PendingReviewIssues(e)` | anade al expediente | 1460 |
| `consultantStepsReviewPage(e)` | solo lee | 1499 |
| `consultantStepsPage()` | solo lee | 1774 |
| `consultantFrictionsPage()` | solo lee | 1780 |
| `consultantRisksPage()` | solo lee | 1783 |
| `consultantImpactPage()` | anade al expediente | 1819 |
| `flowReview(e,steps,fr)` | solo lee | 1824 |

**AUNEA-FE-PROC-EDITOR-020** — PURPOSE: Build/review the AS-IS with the 20 canonical Process Step attributes and anchored Friction records. INPUTS: canonical schema option sets, engagement Process Steps/Frictions and user edits. OUTPUTS: RT_PROCESS_STEP-compatible local records and RT_FRICTION-compatible local records; Pain_ID remains derived. SIDE_EFFECTS: engagement state, AS-IS confirmation invalidation, audit trail.

Cubre: `minutesFrom`, `displayDuration`, `stepMeta`, `frictionMeta`, `migrateProcessCaptureIntegrity`, `painForFriction`, `processLayerState`, `processLayerKeySafe`, `invalidateProcessLayersSafe`, `selectedHtml`, `catalogOtherOption`, `selectedOtherMissingDetail`, `processRefIncludes`, `processRefWithout`, `processDecisionStep`

**AUNEA-FE-PROC-BRANCH-075** — PURPOSE: keep a decision as one main lane plus one temporary alternative lane; nested decisions are INPUTS: active ProcessSteps and their normal_next_step / exception_path.destination_step. OUTPUTS: branch membership used only by editor constraints and graph layout; no duplicate routing data. SIDE_EFFECTS: none.

Cubre: `processBranchStructure`, `processStepInsideBranch`

## Proceso · confirmación de capas

`3_SYSTEM/frontend/domain/process-lifecycle.js`

| Llamada | Efecto | Linea |
|---|---|---|
| `processLayerConfirmations(e)` | solo lee | 9 |
| `processLayerKey(tab)` | solo lee | 14 |
| `allProcessLayersConfirmed(e)` | solo lee | 16 |
| `invalidateProcessLayers(e,from='map')` | solo lee | 18 |
| `confirmProcessLayer(tab)` | marca el expediente como cambiado · anade al expediente | 26 |
| `confirmAsIs()` | solo lee | 102 |
| `invalidateAsIsClosure(e,reason='cambio en cierre de sesión')` | marca el expediente como cambiado | 104 |
| `confirmClosingAsIs()` | solo lee | 111 |

**AUNEA-FE-PROC-LIFECYCLE-030** — PURPOSE: Own lifecycle-only actions for Process Steps/Friction records and AS-IS confirmation, separate from editors and engine adapters. INPUTS: current Engagement, step/friction ids and explicit consultant confirmation. OUTPUTS: SUPERSEDED lifecycle state and AS-IS confirmation state. SIDE_EFFECTS: engagement state mutation, audit/dirty state and DOM re-render.

Cubre: `processLayerConfirmations`, `processLayerKey`, `allProcessLayersConfirmed`, `invalidateProcessLayers`, `confirmProcessLayer`, `confirmAsIs`, `invalidateAsIsClosure`, `confirmClosingAsIs`

## Proceso · retirada de pasos y fricciones

`3_SYSTEM/frontend/domain/process-supersede.js`

| Llamada | Efecto | Linea |
|---|---|---|
| `supersedeStep(stepId)` | marca el expediente como cambiado | 9 |
| `supersedeFriction(frId)` | solo lee | 40 |

**AUNEA-FE-PROCESS-SUPERSEDE-762** — PURPOSE: Retirar pasos y fricciones conservando trazabilidad INPUTS: Estado del estudio y selección actual OUTPUTS: Proyección de la vista o validación SIDE_EFFECTS: Estado de sesión según la acción

Cubre: `supersedeStep`, `supersedeFriction`

## Proceso · integridad del grafo

`3_SYSTEM/frontend/domain/process-integrity.js`

| Llamada | Efecto | Linea |
|---|---|---|
| `asisBranchingStep(s)` | solo lee | 21 |
| `asisStepDeclaresFailureCost(s)` | solo lee | 38 |
| `asisExceptionCostDeclared(s)` | solo lee | 44 |
| `asisExceptionCostIssue(s,i)` | solo lee | 48 |
| `processLayerIntegrityIssues(e,key)` | solo lee | 58 |
| `captureIntegrityIssues(e)` | solo lee | 179 |

**AUNEA-FE-ASIS-BRANCH-TYPE-550** — PURPOSE: impedir que un AS-IS se confirme con una decisión o una aprobación que sólo tiene una INPUTS: pasos activos. OUTPUTS: incidencias de integridad. No cambia datos ni cálculos.

Cubre: `asisBranchingStep`

## Proceso · coherencia de la captura

`3_SYSTEM/frontend/domain/process-consistency.js`

| Llamada | Efecto | Linea |
|---|---|---|
| `consistencyValueSignature(v)` | solo lee | 11 |
| `processParticipantsFinalConfirmation(e)` | solo lee | 21 |
| `processParticipantsScopeReview(e)` | solo lee | 31 |
| `scopeReviewTokens(value)` | solo lee | 62 |
| `processScopeReviewFingerprint(e)` | solo lee | 71 |
| `processScopeReviewSignals(e)` | anade al expediente | 78 |
| `scopeReviewAcknowledged(e)` | anade al expediente | 106 |
| `preCloseConsistencyReview(e,completion)` | anade al expediente | 111 |

**AUNEA-FE-ASIS-CONSISTENCY-076** — PURPOSE: Surface already-governed capture/integrity contradictions before sealing DF093, grouped as INPUTS: current Engagement, existing layer integrity, canonical requiredness/completion and reused values. OUTPUTS: ephemeral review items with severity + navigation target; blockers prevent PG09 closure. SIDE_EFFECTS: none. No persistence, no engine calculation and no new business field.

Cubre: `consistencyValueSignature`

**AUNEA-FE-ASIS-SCOPE-079** — PURPOSE: flag traceable inconsistencies before AS-IS signoff without pretending that INPUTS: confirmed scope text, legacy process label, active step labels and routing. OUTPUTS: review signals + a version-bound explicit review marker, never new facts. SIDE_EFFECTS: none in review function; marker written only after user confirmation.

Cubre: `scopeReviewTokens`, `processScopeReviewFingerprint`, `processScopeReviewSignals`, `scopeReviewAcknowledged`

## Proceso · acceso del editor

`3_SYSTEM/frontend/domain/process-editor-lease.js`

| Llamada | Efecto | Linea |
|---|---|---|
| `readProcessEditorLease()` | solo lee | 15 |
| `writeProcessEditorLease(engagementId,token)` | solo lee | 24 |
| `processEditorToken()` | solo lee | 30 |
| `isAsisConsoleLocked(e=currentEng()` | solo lee | 35 |
| `guardAsisMutation()` | solo lee | 40 |
| `asisConsoleLockNotice()` | solo lee | 46 |
| `applyAsisConsoleEditLock()` | solo lee | 50 |
| `releaseProcessEditorLease(token=processEditorToken()` | solo lee | 65 |
| `startProcessEditorLease()` | solo lee | 71 |
| `startProcessEditorLeaseMonitor()` | solo lee | 82 |
| `openProcessEditorWindow()` | solo lee | 95 |
| `closeProcessEditorWindow()` | solo lee | 113 |

**AUNEA-FE-ASIS-CLIENT-EDITOR-074** — PURPOSE: Open the consultant-owned client-first editor in a separate tab over the same Engagement, keep INPUTS: current Engagement, localStorage lease, #process-editor window. OUTPUTS: one editable AS-IS surface at a time; Console remains readable but locked for AS-IS mutation. SIDE_EFFECTS: localStorage ephemeral lease, popup/tab lifecycle, DOM lock state.

Cubre: `readProcessEditorLease`, `writeProcessEditorLease`, `processEditorToken`, `isAsisConsoleLocked`, `guardAsisMutation`, `asisConsoleLockNotice`, `applyAsisConsoleEditLock`, `releaseProcessEditorLease`, `startProcessEditorLease`, `startProcessEditorLeaseMonitor`, `openProcessEditorWindow`, `closeProcessEditorWindow`

## Proceso · sugerencias

`3_SYSTEM/frontend/domain/process-suggestions.js`

| Llamada | Efecto | Linea |
|---|---|---|
| `processSuggestionTypeLabel(type)` | solo lee | 9 |
| `processSuggestionIdList(values)` | solo lee | 10 |
| `processSuggestionLabels(setId,values)` | solo lee | 11 |
| `processSuggestionSyntheticContext(e)` | solo lee | 12 |
| `processSuggestionFirstStep(e,s,existing)` | solo lee | 13 |
| `processSuggestionPreviousStep(e,s,existing,linkFromStepId)` | solo lee | 14 |
| `processSuggestionStartArtifacts(e)` | anade al expediente | 15 |
| `processSuggestionHasEmailStart(e)` | solo lee | 16 |
| `processSuggestionHasPdfStart(e)` | solo lee | 17 |
| `processSuggestionAdd(map,field,suggestion)` | anade al expediente | 18 |
| `processStepSuggestions(e,s,{existing=null,linkFromStepId=null}={})` | solo lee | 19 |
| `processSuggestionValueText(s)` | solo lee | 61 |
| `processSuggestionHtml(field,suggestions)` | solo lee | 62 |
| `processSuggestionTrace(s,suggestion,accepted)` | solo lee | 71 |
| `processSuggestionSetSingle(id,value)` | solo lee | 72 |
| `processSuggestionSetMulti(id,values,{replace=false}={})` | solo lee | 73 |
| `processSuggestionFieldControl(field)` | solo lee | 74 |
| `processSuggestionSnapshot(field)` | solo lee | 75 |
| `processSuggestionRestore(field,snapshot)` | solo lee | 81 |
| `applyProcessStepSuggestion(field,suggestion,s,choiceValue='')` | solo lee | 88 |
| `processSuggestionSetRowState(row,state)` | solo lee | 101 |
| `processSuggestionFieldNodes(field)` | solo lee | 107 |
| `bindProcessStepSuggestions(s,suggestionMap)` | solo lee | 113 |

**AUNEA-FE-PROCESS-SUGGESTION-ENGINE-010** — PURPOSE: reuse, derive, infer and flag coherence without auto-confirming client reality.

Cubre: `processSuggestionTypeLabel`, `processSuggestionIdList`, `processSuggestionLabels`, `processSuggestionSyntheticContext`, `processSuggestionFirstStep`, `processSuggestionPreviousStep`, `processSuggestionStartArtifacts`, `processSuggestionHasEmailStart`, `processSuggestionHasPdfStart`, `processSuggestionAdd`, `processStepSuggestions`, `processSuggestionValueText`, `processSuggestionHtml`, `processSuggestionTrace`, `processSuggestionSetSingle`, `processSuggestionSetMulti`, `processSuggestionFieldControl`, `processSuggestionSnapshot`, `processSuggestionRestore`, `applyProcessStepSuggestion`, `processSuggestionSetRowState`, `processSuggestionFieldNodes`, `bindProcessStepSuggestions`

## Riesgos

`3_SYSTEM/frontend/domain/risk.js`

| Llamada | Efecto | Linea |
|---|---|---|
| `mergeReviewCandidateEvidence(current,x)` | solo lee | 6 |
| `riskDropdown(id,opts,value='',placeholder='Selecciona…')` | solo lee | 13 |
| `riskRelatedFrictions(e,r)` | solo lee | 16 |
| `migrateRiskCaptureIntegrity(engagements=[])` | solo lee | 21 |
| `riskCandidateReview(candidate,registered)` | solo lee | 46 |
| `riskIncompleteFields(r)` | solo lee | 61 |
| `riskReviewActionPanel(e)` | solo lee | 75 |
| `reviewRiskCandidates()` | solo lee | 83 |
| `riskBuilder(e)` | solo lee | 119 |
| `addRisk(preselectedSteps=[],editIndex=null,candidate=null)` | solo lee | 143 |
| `deleteRisk(index)` | solo lee | 222 |

## Economia

`3_SYSTEM/frontend/domain/economics.js`

| Llamada | Efecto | Linea |
|---|---|---|
| `econDriverLabel(driverId)` | solo lee | 25 |
| `econNullableNumber(value)` | solo lee | 30 |
| `econHoursFrom(value,unit='h')` | solo lee | 34 |
| `econAnnualTimeControl(id,hours=0,unit='h')` | solo lee | 39 |
| `econDropdown(id,opts,value='',placeholder='Selecciona…')` | solo lee | 45 |
| `economicTimeRequest(e,stepIds=[])` | solo lee | 52 |
| `economicTimeProjection(e,stepIds=[])` | solo lee | 66 |
| `economicProjectionForDriver(projection,driver)` | solo lee | 98 |
| `economicAutoFilledDrivers()` | solo lee | 122 |
| `economicAutoFilledDriversText()` | solo lee | 129 |
| `economicDriverUi(driver)` | solo lee | 137 |
| `economicScopeOverlaps(a=[],b=[])` | solo lee | 159 |
| `economicMetricShape(driver,row={})` | solo lee | 163 |
| `normalizedEconomicDriverRecord(row={})` | solo lee | 171 |
| `migrateEconomicInputsToDriverShape(engagements=[])` | solo lee | 184 |
| `economicInputIntegrityIssues(e)` | anade al expediente | 206 |
| `economicCaptureIssues(e,draft)` | anade al expediente | 230 |
| `economicReviewCandidates(e)` | anade al expediente | 252 |
| `reviewEconomicCandidates()` | solo lee | 302 |
| `economicEvidenceLabel(value)` | anade al expediente | 327 |
| `economicEvidenceOptions(selectedValue)` | solo lee | 332 |
| `economicRecordSummary(x)` | solo lee | 338 |
| `economicRecordCompletenessIssues(x,index=0)` | anade al expediente | 364 |
| `economicBuilder(e)` | solo lee | 385 |
| `addEconomic(preselectedSteps=[],editIndex=null,forceSuggestedScope=false,candidate=null)` | solo lee | 398 |
| `deleteEconomic(index)` | solo lee | 587 |
| `informativeLaborCapacity(output)` | solo lee | 609 |

**AUNEA-FE-ECON-CAPTURE-030** — PURPOSE: Render and capture explicit EconomicInput records while preserving active/wait/direct-loss/tool/cash categories; never annualize Process Step time or calculate official economics in the browser. INPUTS: current Engagement, explicit consultant-entered annual values and evidence quality. OUTPUTS: engagement.economicInputs records matching the backend EconomicInput contract. SIDE_EFFECTS: modal DOM and engagement state mutation; no official economics calculation.

Cubre: `econDriverLabel`, `econNullableNumber`, `econHoursFrom`, `econAnnualTimeControl`, `econDropdown`, `economicTimeRequest`, `economicTimeProjection`, `economicProjectionForDriver`

**AUNEA-FE-ECON-ADOPT-HOURS-732** — PURPOSE: El aviso del coste vacío pedía «declarar horas anuales por rol en un driver de trabajo INPUTS: ninguno; sondea la propia función con una proyección sintética completa. OUTPUTS: los ids con autorelleno y sus etiquetas en castellano. SIDE_EFFECTS: ninguno.

Cubre: `economicAutoFilledDrivers`, `economicAutoFilledDriversText`

**AUNEA-FE-ECON-OVERLAP-036** — INPUTS: Current Engagement EconomicInputs, active Frictions and draft EconomicInput. OUTPUTS: Spanish reasons to hold unproven additive entries; no calculations or new fields. SIDE_EFFECTS: None. CHANGE_RISK: HIGH.

Cubre: `economicScopeOverlaps`, `economicMetricShape`, `normalizedEconomicDriverRecord`, `migrateEconomicInputsToDriverShape`, `economicInputIntegrityIssues`, `economicCaptureIssues`

**AUNEA-FE-ECON-INFORMATIVE-690** — PURPOSE: Presentar lo que el backend ya calculó en process_labor_capacity, sin recalcular nada. INPUTS: el diagnóstico vigente del expediente. OUTPUTS: cifra orientativa, si es total o subtotal, y la nota del propio motor. SIDE_EFFECTS: ninguna.

Cubre: `informativeLaborCapacity`

## Suficiencia de la captura

`3_SYSTEM/frontend/domain/completion.js`

| Llamada | Efecto | Linea |
|---|---|---|
| `completionMissingDetail(e)` | solo lee | 11 |
| `completionEvidencePending(e)` | anade al expediente | 20 |
| `completionEngineGates(e)` | solo lee | 27 |
| `completionBlockers(missing,gateSummary)` | anade al expediente | 32 |
| `completionStageReviewed(s,e)` | solo lee | 50 |
| `completionStageStats(e)` | solo lee | 65 |
| `completionOverallStats(e)` | solo lee | 74 |
| `engagementCompletion(e)` | solo lee | 80 |

**AUNEA-FE-DIAG-COMPLETION-070** — PURPOSE: Compose a single branch-aware readiness signal (stages reviewed, required-applicable completion, concrete pending items, engine gates, ready-to-calculate) from the already-canonical gap/gate functions, so no screen computes its own "answered/100"-style denominator again. INPUTS: current engagement (answers, processSteps, frictions, economicInputs, engineGates, confirmedAsIs) and the canonical schema. OUTPUTS: engagementCompletion(e) — stagesReviewed/stagesTotal, requiredApplicable/requiredComplete, missing[], evidencePending[], engineGates, readyToCalculate, blockers[], plus stage/overall pct kept as secondary data only. SIDE_EFFECTS: none — pure read/derive, no state mutation, no HTTP.

Cubre: `completionMissingDetail`, `completionEvidencePending`, `completionEngineGates`, `completionBlockers`, `completionStageReviewed`, `completionStageStats`, `completionOverallStats`, `engagementCompletion`

## No-Reask · no repreguntar

`3_SYSTEM/frontend/domain/no-reask.js`

| Llamada | Efecto | Linea |
|---|---|---|
| `activeSteps(e)` | solo lee | 10 |
| `activeFrictions(e)` | solo lee | 11 |
| `unique(values)` | solo lee | 12 |
| `scalarNumber(v)` | solo lee | 13 |
| `activeTimeContributors(e)` | solo lee | 18 |
| `waitTimeContributors(e)` | solo lee | 22 |
| `canonicalValueFromLabel(setId,value)` | solo lee | 23 |
| `canonicalMultiSelectMaximum(fid)` | solo lee | 40 |
| `reaskState(e)` | solo lee | 41 |
| `explicitReaskAllowed(fid,e)` | solo lee | 42 |
| `valuePresent(v)` | solo lee | 43 |
| `confirmedDuplicateEntryValuePresent(v)` | solo lee | 44 |
| `canonicalFieldValidationIssue(f,v,e)` | solo lee | 48 |
| `canonicalFieldValuePresent(f,v,e)` | solo lee | 110 |
| `canonicalFieldRequiredNow(f,e)` | solo lee | 111 |
| `canonicalFieldIntegrityIssues(e)` | solo lee | 115 |
| `processDataSources(steps)` | solo lee | 135 |
| `processDocumentArtifacts(steps)` | solo lee | 139 |
| `globalFailureReview(e)` | solo lee | 142 |
| `derivedExceptionReview(steps)` | solo lee | 151 |
| `derivedApprovalReview(steps)` | solo lee | 161 |
| `derivedRiskIrreversibility(e)` | solo lee | 173 |
| `reusedValue(fid,e)` | solo lee | 184 |
| `effectiveValue(f,e)` | solo lee | 234 |
| `riskBranchSignal(e,steps,fr,answers)` | solo lee | 249 |
| `branchActive(ruleId,e)` | solo lee | 259 |
| `structuredCaptureOwner(f)` | solo lee | 287 |
| `questionVisible(f,e)` | anade al expediente | 295 |
| `canonicalMissingRequired(e)` | solo lee | 333 |
| `missingRequired(e)` | solo lee | 342 |
| `formatContextValue(f,v)` | solo lee | 343 |
| `contextOnly(f,e,val)` | solo lee | 352 |
| `requiresDerivedConfirmation(f)` | solo lee | 361 |
| `derivedFingerprint(v)` | solo lee | 362 |
| `derivedConfirmation(f,e,reuse=reusedValue(f.Field_ID,e)` | solo lee | 363 |
| `pg05ReviewValue(fid,e,reuse)` | marca el expediente como cambiado | 364 |
| `isDerivedConfirmed(f,e,reuse=reusedValue(f.Field_ID,e)` | solo lee | 369 |
| `confirmDerivedValue(fid)` | solo lee | 370 |
| `undoDerivedConfirmation(fid)` | solo lee | 378 |
| `reuseWriteTargetIndex()` | solo lee | 398 |
| `pageLabelEs(page)` | solo lee | 411 |
| `reuseSourceInfo(f)` | solo lee | 412 |
| `writeThroughTarget(f)` | solo lee | 433 |
| `writeThroughToOwner(fid,value,e)` | solo lee | 439 |
| `economicConditionalTimeContext(fid,e)` | solo lee | 470 |
| `migrateDf074ToRiskDerived(engagements=[])` | solo lee | 483 |
| `approvalCriteriaSource(step,steps)` | solo lee | 505 |
| `riskDerivedSourceGaps(fid,e)` | anade al expediente | 518 |
| `structuredRiskDerivedReviewHtml(fid,e)` | solo lee | 534 |
| `renderQuestion(f,e)` | solo lee | 567 |
| `bindNoReask()` | solo lee | 647 |

**AUNEA-FE-DIAG-NOREASK-050** — PURPOSE: Apply NR01–NR15 so previously captured/derived information is reused, contextualized and only reopened for an allowed reason. INPUTS: Company/Contact/Engagement answers, Process Steps, Frictions, risks and evidence-tagged economics. OUTPUTS: effective values, branch visibility, contextual rendering and branch-aware required gaps. SIDE_EFFECTS: explicit corrections write through to the owning CRM/engagement source; derived confirmations are audit/UI metadata only; no engine outputs are calculated.

Cubre: `activeSteps`, `activeFrictions`, `unique`, `scalarNumber`, `activeTimeContributors`, `waitTimeContributors`, `canonicalValueFromLabel`, `canonicalMultiSelectMaximum`, `reaskState`, `explicitReaskAllowed`, `valuePresent`, `confirmedDuplicateEntryValuePresent`, `canonicalFieldValidationIssue`, `canonicalFieldValuePresent`, `canonicalFieldRequiredNow`, `canonicalFieldIntegrityIssues`

## Snapshot confirmado

`3_SYSTEM/frontend/domain/session-snapshot.js`

| Llamada | Efecto | Linea |
|---|---|---|
| `sessionStateFor(stageId)` | solo lee | 30 |
| `sessionLayersFor(stageId)` | solo lee | 31 |
| `clientStep(s, index)` | solo lee | 34 |
| `clientFriction(f)` | solo lee | 54 |
| `clientRisk(r, i)` | solo lee | 63 |
| `clientImpact(x, i)` | solo lee | 73 |
| `clientProcessMap(e)` | solo lee | 87 |
| `buildSessionSnapshot(e)` | solo lee | 96 |
| `publishSessionSnapshot(e)` | solo lee | 144 |
| `readSessionSnapshot()` | solo lee | 154 |

**AUNEA-FE-SESSION-SNAPSHOT-010** — PURPOSE: Build the only thing the Session Display is ever given. What the client must not see is not

Cubre: `sessionStateFor`, `sessionLayersFor`, `clientStep`, `clientFriction`, `clientRisk`, `clientImpact`, `clientProcessMap`, `buildSessionSnapshot`, `publishSessionSnapshot`, `readSessionSnapshot`

## Banco de trabajo del analisis

`3_SYSTEM/frontend/domain/analysis-workbench.js`

| Llamada | Efecto | Linea |
|---|---|---|
| `solutionOptionCatalogue()` | solo lee | 40 |
| `solutionOptionLabel(aiId)` | solo lee | 44 |
| `asisAnalysisSnapshot(e)` | solo lee | 47 |
| `asisAnalysisSource(e)` | solo lee | 50 |
| `asisAnalysisKey(e)` | solo lee | 53 |
| `asisAnalysisResult(e)` | solo lee | 62 |
| `runAsisAnalysis(e)` | solo lee | 66 |
| `asisOwnerCollectionValue(field,record)` | solo lee | 93 |
| `asisFieldInventory(record)` | anade al expediente | 140 |
| `asisReadableValue(field,raw,record)` | solo lee | 189 |
| `asisFieldValueDisplay(field,record,snap)` | solo lee | 238 |
| `asisConfirmedDataHtml(e)` | solo lee | 272 |
| `asisSourceTime(v)` | solo lee | 339 |
| `asisSourceBoundary(record,fid)` | anade al expediente | 343 |
| `asisPointRecords(record)` | anade al expediente | 350 |
| `asisPointReviewHtml(p)` | solo lee | 377 |
| `asisPointCardsHtml(record)` | anade al expediente | 460 |
| `asisCoverageHtml(e,baseline)` | solo lee | 494 |
| `asisDirectionCardsHtml(e)` | solo lee | 660 |
| `asisBaselineHtml(e)` | solo lee | 693 |

**AUNEA-FE-ASIS-WORKBENCH-152** — PURPOSE: Show what captured AS-IS data supports, what remains unknown, and where options differ. INPUTS: sealed Engagement snapshot, canonical schema and optional server-owned AS-IS analysis. OUTPUTS: source audit, traceable point cards and conditional exploration; no official prices/savings. SIDE_EFFECTS: none on Engagement or AS-IS; server call results live in memory, bound to snapshot.

Cubre: `solutionOptionCatalogue`, `solutionOptionLabel`, `asisAnalysisSnapshot`, `asisAnalysisSource`, `asisAnalysisKey`, `asisAnalysisResult`, `runAsisAnalysis`

**AUNEA-FE-PG10-COVERAGE-READINESS-162** — OUTPUT: inspectable capture integrity, backend analysis sufficiency and consultant decisions.

Cubre: `asisCoverageHtml`

## TO-BE

`3_SYSTEM/frontend/domain/tobe-model.js`

| Llamada | Efecto | Linea |
|---|---|---|
| `tobeHistory(e)` | solo lee | 4 |
| `latestTobe(e)` | solo lee | 5 |
| `trabajoInternoPrimerFalta(e)` | solo lee | 13 |
| `trabajoInternoFaltaTexto(e)` | solo lee | 36 |
| `trabajoInternoFaltaBoton(e)` | solo lee | 40 |
| `tobeEditable(p)` | solo lee | 45 |
| `tobeSourceSteps(e)` | marca el expediente como cambiado · anade al expediente | 46 |
| `createTobeDraft(e)` | solo lee | 47 |
| `nextTobeStatus(p)` | solo lee | 49 |
| `tobeMeaningfulDesignValue(v)` | solo lee | 61 |
| `tobeActivityDesignIssue(item)` | solo lee | 65 |
| `tobeRequiredFields(item)` | solo lee | 100 |
| `tobeFutureTimeComparison(item,sourceStep)` | solo lee | 125 |
| `tobeTimeNeedsSource(item)` | solo lee | 137 |
| `tobeMinutesInput(value)` | solo lee | 141 |
| `tobeDocumentedTime(item,sourceStep)` | solo lee | 146 |
| `tobeTimeLabels(item,sourceStep)` | solo lee | 156 |
| `tobeFieldSatisfied(item,key)` | solo lee | 173 |
| `tobePendingFieldKey(item)` | anade al expediente | 182 |
| `tobeReviewBlockers(e,p,report=null)` | solo lee | 192 |
| `tobeReviewReadiness(e,p)` | solo lee | 259 |
| `advanceTobeStatus(e)` | solo lee | 263 |
| `reviewedDesignReference(e,review)` | solo lee | 286 |
| `specificationNotes(e,tobe)` | solo lee | 293 |

**AUNEA-FE-PG11-TIME-COMPARISON-600** — INPUTS: el elemento TO-BE y su paso del AS-IS confirmado. OUTPUTS: linea base, duración futura, si son comparables y la diferencia. No decide ahorro. SIDE_EFFECTS: ninguno. No estima, no monetiza, no toca el expediente.

Cubre: `tobeFutureTimeComparison`, `tobeTimeNeedsSource`, `tobeMinutesInput`, `tobeDocumentedTime`, `tobeTimeLabels`

**AUNEA-FE-DESIGN-LINK-616** — SIDE_EFFECTS: none. CHANGE_RISK: HIGH.

Cubre: `reviewedDesignReference`, `specificationNotes`

## TO-BE · transacciones

`3_SYSTEM/frontend/domain/tobe-transactions.js`

| Llamada | Efecto | Linea |
|---|---|---|
| `tobeRulesResultIssue(data)` | solo lee | 13 |
| `tobeDesignState(p)` | solo lee | 29 |
| `tobeAlternativeKey(e,p,id)` | solo lee | 30 |
| `tobeProjectAlternative(e,p,candidate)` | anade al expediente | 31 |
| `tobeTransactionChanges(before,after,path=[])` | solo lee | 89 |
| `tobeStableDesignValue(value)` | solo lee | 106 |
| `tobeSameDesignState(a,b)` | solo lee | 112 |
| `tobeAlternativePreviewRevision(e,preview)` | solo lee | 115 |
| `tobeTransactionRead(root,path)` | solo lee | 159 |
| `tobeTransactionWrite(root,change,reverse=false)` | marca el expediente como cambiado · guarda | 160 |
| `tobeCommitAlternative(e,preview)` | solo lee | 165 |
| `tobeUndoAlternative(e,sourceId=null)` | solo lee | 213 |
| `tobeOpportunitySources(e,p,item)` | solo lee | 242 |
| `tobeOpportunityContext(e,p,item)` | solo lee | 258 |
| `tobeAlternativesHtml(e,p,item)` | solo lee | 294 |
| `tobeAlternativeChangesHtml(e,preview)` | solo lee | 409 |
| `tobeAlternativePendingHtml(preview)` | solo lee | 483 |
| `tobeAlternativeRouteChoicesHtml(e,p,candidate)` | solo lee | 494 |
| `tobeAlternativeIsKeep(candidate)` | solo lee | 525 |
| `tobeAlternativeDecisionIssue(preview)` | solo lee | 528 |
| `tobeAlternativeConfirmFeedback(issue,focusRequired=false)` | solo lee | 545 |
| `tobeAlternativeScopedFindingsHtml(e,preview)` | solo lee | 581 |
| `tobeAlternativeDecisionHtml(preview)` | solo lee | 601 |
| `tobePaintAlternativePreview(e,preview)` | solo lee | 626 |
| `tobeOpenAlternative(e,candidate)` | solo lee | 649 |

**AUNEA-FE-PG11-OPPORTUNITY-WORKBENCH-364** — OUTPUT: grouped cards only; all actions still use the existing preview owner.

Cubre: `tobeOpportunitySources`, `tobeOpportunityContext`, `tobeAlternativesHtml`

**AUNEA-FE-PG11-PREVIEW-COMPARISON-358** — PURPOSE: Read-only comparison from one TO-BE owner and projected state. INPUTS: transient preview.bef​ore/projected. OUTPUTS: HTML comparison, pending and status. SIDE_EFFECTS: none. The preview is recomputed before any confirmation.

Cubre: `tobeAlternativeChangesHtml`, `tobeAlternativePendingHtml`, `tobeAlternativeRouteChoicesHtml`

## IA interna

`3_SYSTEM/frontend/domain/internal-ai-pilot.js`

| Llamada | Efecto | Linea |
|---|---|---|
| `internalAiProgressHtml(e,mode)` | solo lee | 14 |
| `internalAiUpdateProgress(e)` | solo lee | 45 |
| `internalAiStart(key,mode)` | solo lee | 61 |
| `internalAiCancelled(key,error)` | solo lee | 75 |
| `internalAiAssertActive(key)` | solo lee | 78 |
| `internalAiFetch(key,url,options={})` | solo lee | 81 |
| `internalAiStop(key)` | solo lee | 86 |
| `internalAiCancel(e)` | solo lee | 94 |
| `internalAiSyncButtons(e)` | solo lee | 109 |
| `internalAiPilotFeedback(e,message,type='info')` | solo lee | 149 |
| `internalAiPilotRefreshPanel(e)` | solo lee | 164 |
| `internalAiGlobalWorking(e)` | solo lee | 238 |
| `internalAiGlobalMessage(e)` | solo lee | 241 |
| `internalAiGlobalRefresh(e)` | solo lee | 244 |
| `tobeGlobalMerge(items,candidate)` | anade al expediente | 272 |
| `tobeGlobalSummary(items,completed=0,total=0)` | solo lee | 292 |
| `generateTobeGlobal(e,options={})` | solo lee | 301 |
| `internalAiPilotKey(e)` | solo lee | 619 |
| `internalAiBoundedDraftItem(item)` | solo lee | 634 |
| `internalAiBoundedReview(review)` | solo lee | 644 |
| `internalAiDraftMatchesTobe(e,data)` | solo lee | 662 |
| `internalAiSavedDraft(e)` | solo lee | 674 |
| `internalAiHistoricalDraft(e)` | solo lee | 684 |
| `internalAiCheckpointValid(e,entry)` | solo lee | 701 |
| `internalAiPendingSteps(e,key)` | solo lee | 714 |
| `internalAiCheckpointSaved(e,key,pending)` | marca el expediente como cambiado · guarda | 727 |
| `internalAiSaveCheckpoint(e,key,pending,model)` | solo lee | 740 |
| `persistTobeAiDraft(e)` | solo lee | 765 |
| `internalAiSavedInBrowser(e,draft)` | solo lee | 798 |
| `internalAiPilotNarrative(value)` | solo lee | 821 |
| `internalAiAuditJson(value,label='JSON técnico')` | solo lee | 829 |
| `internalAiAuditValues(value)` | solo lee | 834 |
| `internalAiAuditContext(trace,index)` | solo lee | 840 |
| `internalAiPilotTracePanel(traces)` | solo lee | 874 |
| `internalAiActivityLabel(e,sourceId)` | solo lee | 899 |
| `internalAiReadableRefs(e,refs)` | solo lee | 908 |
| `internalAiReviewIssue(issue)` | solo lee | 916 |
| `internalAiReviewPanel(review)` | solo lee | 922 |
| `internalAiPendingPanel(e,key,pending,feedback)` | solo lee | 935 |
| `internalAiPilotPanel(e)` | solo lee | 990 |
| `generateTobeBySteps(e,key,snap,availability,fresh=false,selectedStepId=null)` | solo lee | 1119 |
| `internalAiConsolidateVerified(e,key,snap,availability,completed,request,mode='ollama')` | solo lee | 1231 |
| `retryTobeAiReviewOnly()` | solo lee | 1292 |
| `generateTobeAiPilot(e,fresh=false,selectedStepId=null)` | guarda | 1354 |
| `applyTobeAiPilot(e)` | solo lee | 1460 |

**AUNEA-FE-PG11-AI-LOCK-286** — PURPOSE: Reflect the existing shared execution guard in every IA trigger;

Cubre: `internalAiSyncButtons`

**AUNEA-FE-PG11-AI-RECOVERY-208** — OUTPUT: bounded, read-only recovery; never promotes a proposal to current DRAFT fields.

Cubre: `internalAiHistoricalDraft`

## IA · calidad global

`3_SYSTEM/frontend/domain/internal-ai-global-quality.js`

| Llamada | Efecto | Linea |
|---|---|---|
| `tobeGlobalQualityGroups(opportunities)` | anade al expediente | 7 |

**AUNEA-FE-PG11-GLOBAL-QUALITY-300** — OUTPUT: non-destructive candidate groups and caution signals.

Cubre: `tobeGlobalQualityGroups`

## Revision humana

`3_SYSTEM/frontend/domain/output-review.js`

| Llamada | Efecto | Linea |
|---|---|---|
| `reviewSources(e)` | solo lee | 8 |
| `reviewFingerprint(sources)` | solo lee | 21 |
| `currentOutputReview(e)` | solo lee | 22 |
| `approvedOutputReview(e)` | solo lee | 27 |
| `reviewPriceAuthorized(r)` | solo lee | 35 |
| `createOutputReview(e,renew=false)` | marca el expediente como cambiado · anade al expediente | 38 |
| `advanceOutputReview(e,includePrice=false,approval=null)` | marca el expediente como cambiado | 45 |
| `reviewDigest(value)` | solo lee | 65 |
| `reviewRequest(review)` | solo lee | 71 |
| `reviewOperation(operation,review)` | solo lee | 79 |
| `approveReviewedOutput(e,includePrice)` | solo lee | 91 |
| `checkReviewIntegrity(review)` | solo lee | 110 |
| `verifyReviewedOutput(e)` | solo lee | 115 |

**AUNEA-FE-OUTPUT-REVIEW-010** — PURPOSE: Bind human approval to the exact engine output, scenario and confirmed AS-IS/TO-BE versions. INPUTS: confirmed snapshot, backend output, selected scenario and approved TO-BE. OUTPUTS: append-only review versions; immutable approved source records. SIDE_EFFECTS: Engagement history and audit; never runs an engine.

Cubre: `reviewSources`, `reviewFingerprint`, `currentOutputReview`, `approvedOutputReview`, `reviewPriceAuthorized`, `createOutputReview`, `advanceOutputReview`

**AUNEA-FE-REVIEW-SYNC-606** — PURPOSE: only a consultant action registers an approval. Presentation verifies it. OUTPUTS: immutable approval receipt. SIDE_EFFECTS: HTTP to internal backend.

Cubre: `reviewDigest`, `reviewRequest`, `reviewOperation`, `approveReviewedOutput`, `checkReviewIntegrity`, `verifyReviewedOutput`

## Contexto de resultados

`3_SYSTEM/frontend/domain/result-context.js`

| Llamada | Efecto | Linea |
|---|---|---|
| `obsoleteEconomicResult(output)` | solo lee | 8 |
| `currentDiagnosticOutput(e)` | solo lee | 11 |
| `diagnosticOutputFreshness(e)` | solo lee | 16 |

**AUNEA-FE-RESULT-CONTEXT-368** — PURPOSE: Deliver the current backend DiagnosticOutput and its source freshness without a second owner. INPUTS: Engagement confirmed AS-IS snapshot, engine input version, technical gate freshness. OUTPUTS: existing DiagnosticOutput reference or null, and existing freshness status. SIDE_EFFECTS: none. Never recomputes, copies or approves an engine result.

Cubre: `obsoleteEconomicResult`, `currentDiagnosticOutput`, `diagnosticOutputFreshness`

## Proyecto y resultados reales

`3_SYSTEM/frontend/domain/project.js`

| Llamada | Efecto | Linea |
|---|---|---|
| `projectById(projectId)` | solo lee | 9 |
| `validateStudyProjects(e,projects)` | solo lee | 10 |
| `projectSource(p)` | solo lee | 18 |
| `specificationMatchesReview(e,s,review)` | solo lee | 19 |
| `approvedSpecification(e,review)` | solo lee | 25 |
| `projectDecisionReadiness(e)` | solo lee | 29 |
| `specificationRequest(e,review,targetPlatform)` | solo lee | 38 |
| `requestProjectSpecification(e,review,targetPlatform)` | marca el expediente como cambiado · anade al expediente | 42 |
| `confirmImplementation(e)` | solo lee | 59 |
| `recordImplementationDecision(e,receipt=null)` | solo lee | 84 |
| `addProjectActual(projectId,input)` | solo lee | 101 |
| `addProjectOutcome(projectId,input)` | solo lee | 107 |
| `projectLearning(p)` | solo lee | 113 |
| `systemBuildRequest(spec)` | marca el expediente como cambiado | 139 |
| `requestSystemBuildPlan(e)` | solo lee | 144 |
| `requestSystemBuildPackage(e)` | solo lee | 160 |
| `systemBuildPlanForSpec(e)` | solo lee | 172 |

**AUNEA-FE-PROJECT-LINK-010** — PURPOSE: Create projects from explicit implementation decisions and preserve historical references. INPUTS: approved output review, approved TO-BE and backend Solution Specification. OUTPUTS: Project references, actual execution records and derived estimate/actual comparisons. SIDE_EFFECTS: state.projects, Engagement lifecycle and audit; no deterministic engine execution.

Cubre: `projectById`, `validateStudyProjects`, `projectSource`, `specificationMatchesReview`, `approvedSpecification`, `projectDecisionReadiness`, `specificationRequest`, `requestProjectSpecification`, `confirmImplementation`, `recordImplementationDecision`, `addProjectActual`, `addProjectOutcome`, `projectLearning`

**AUNEA-FE-SYSBUILD-GATE-710** — PURPOSE: El System Builder convierte una especificación de solución en decisiones de INPUTS: especificación de la versión en curso. OUTPUTS: plan o paquete del backend. SIDE_EFFECTS: HTTP; el backend registra la ejecución en su propia traza. CHANGE_RISK: MEDIUM.

Cubre: `systemBuildRequest`, `requestSystemBuildPlan`, `requestSystemBuildPackage`, `systemBuildPlanForSpec`
