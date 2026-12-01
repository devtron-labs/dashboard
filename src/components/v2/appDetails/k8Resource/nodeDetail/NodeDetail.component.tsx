/*
 * Copyright (c) 2024. Devtron Inc.
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import React, { type JSX, useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom'

import {
    Button,
    ButtonVariantType,
    capitalizeFirstLetter,
    Checkbox,
    CHECKBOX_VALUE,
    ComponentSizeType,
    ConfigurationType,
    DeploymentAppTypes,
    FormProps,
    getAIAnalyticsEvents,
    Icon,
    noop,
    OptionsBase,
    OptionType,
    SegmentedControlProps,
    showError,
    TabGroup,
    TabProps,
    ToastManager,
    ToastVariantType,
} from '@devtron-labs/devtron-fe-common-lib'

import ICArrowsLeftRight from '@Icons/ic-arrows-left-right.svg?react'
import ICCheck from '@Icons/ic-check.svg?react'
import ICPencil from '@Icons/ic-pencil.svg?react'
import { importComponentFromFELibrary } from '@Components/common'
import { K8S_EMPTY_GROUP } from '@Components/ResourceBrowser/Constants'
import { K8sResourceDetailURLParams } from '@Components/ResourceBrowser/ResourceList/types'
import { EDITOR_VIEW } from '@Config/constants'

import DeleteIcon from '../../../../../assets/icons/ic-delete-interactive.svg?react'
import EphemeralIcon from '../../../../../assets/icons/ic-ephemeral.svg?react'
import { Nodes } from '../../../../app/types'
import { CLUSTER_NODE_ACTIONS_LABELS } from '../../../../ClusterNodes/constants'
import DeleteResourcePopup from '../../../../ResourceBrowser/ResourceList/DeleteResourcePopup'
import MessageUI, { MsgUIType } from '../../../common/message.ui'
import {
    AppType,
    ManifestActionPropsType,
    ManifestCodeEditorMode,
    ManifestViewRefType,
    Node,
    NodeDetailPropsType,
    NodeType,
    Options,
} from '../../appDetails.type'
import IndexStore from '../../index.store'
import EventsComponent from './NodeDetailTabs/Events.component'
import LogsComponent from './NodeDetailTabs/Logs.component'
import ManifestComponent from './NodeDetailTabs/Manifest.component'
import TerminalComponent from './NodeDetailTabs/Terminal.component'
import EphemeralContainerDrawer from './EphemeralContainerDrawer'
import { getManifestResource, updateManifestResourceHelmApps } from './nodeDetail.api'
import { NodeDetailTab, ParamsType } from './nodeDetail.type'
import { getContainersData, getNodeDetailTabs } from './nodeDetail.util'

import './nodeDetail.css'

const isFELibAvailable = importComponentFromFELibrary('isFELibAvailable', false, 'function')
const ToggleManifestConfigurationMode = importComponentFromFELibrary(
    'ToggleManifestConfigurationMode',
    null,
    'function',
)
const RBRestartWorkloadModal = importComponentFromFELibrary('RBRestartWorkloadModal', null, 'function')
const PortForwardModal = importComponentFromFELibrary('PortForwardModal', null, 'function')

const NodeDetailComponent = ({
    loadingResources,
    isResourceBrowserView,
    lowercaseKindToResourceGroupMap,
    logSearchTerms,
    setLogSearchTerms,
    removeTabByIdentifier,
    updateTabUrl,
    isExternalApp,
    clusterName = '',
    isDynamicTabsStuck,
    handleStickDynamicTabsToTop,
}: NodeDetailPropsType) => {
    const location = useLocation()
    const appDetails = IndexStore.getAppDetails()
    const params = useParams<ParamsType & K8sResourceDetailURLParams>()
    const [tabs, setTabs] = useState([])
    const [selectedTabName, setSelectedTabName] = useState('')
    const [resourceContainers, setResourceContainers] = useState<OptionsBase[]>([])
    const [isResourceDeleted, setResourceDeleted] = useState(false)
    const [isManagedFields, setManagedFields] = useState(false)
    const [hideManagedFields, setHideManagedFields] = useState(true)
    const nodeType = params.kind ?? params.nodeType
    const [fetchingResource, setFetchingResource] = useState(
        isResourceBrowserView && nodeType === Nodes.Pod.toLowerCase(),
    )
    const [showRestartModal, setShowRestartModal] = useState(false)
    const [showPortForwardModal, setShowPortForwardModal] = useState(false)
    const [selectedContainer, setSelectedContainer] = useState<Map<string, string>>(new Map())
    const [showEphemeralContainerDrawer, setShowEphemeralContainerDrawer] = useState<boolean>(false)
    const [ephemeralContainerType, setEphemeralContainerType] = useState<string>(EDITOR_VIEW.BASIC)
    const [targetContainerOption, setTargetContainerOption] = useState<OptionType[]>([])
    const [imageListOption, setImageListOption] = useState<OptionType[]>([])
    const podMetaData = !isResourceBrowserView && IndexStore.getMetaDataForPod(params.podName)
    const [showDeleteDialog, setShowDeleteDialog] = useState(false)
    const [showManifestCompareView, setShowManifestCompareView] = useState(false)
    const [manifestCodeEditorMode, setManifestCodeEditorMode] = useState<ManifestCodeEditorMode>(null)

    const toggleManagedFields = (managedFieldsExist: boolean) => {
        if (selectedTabName === NodeDetailTab.MANIFEST && managedFieldsExist) {
            setManagedFields(true)
        } else {
            setManagedFields(false)
        }
    }

    const _selectedResource = useMemo(
        () =>
            lowercaseKindToResourceGroupMap[
                `${params.group === K8S_EMPTY_GROUP ? '' : params.group?.toLowerCase()}-${nodeType.toLowerCase()}`
            ],
        [lowercaseKindToResourceGroupMap, nodeType, params.group],
    )

    const resourceName = isResourceBrowserView ? params.name : params.podName

    const selectedResource = {
        clusterId: +params.clusterId,
        clusterName,
        kind: _selectedResource?.gvk.Kind as string,
        version: _selectedResource?.gvk.Version,
        group: _selectedResource?.gvk.Group,
        namespace: params.namespace,
        name: resourceName,
        containers: [],
    }

    const currentResource = isResourceBrowserView
        ? selectedResource
        : appDetails.resourceTree.nodes.filter(
              (data) => data.name === params.podName && data.kind.toLowerCase() === nodeType,
          )[0]

    const showDesiredAndCompareManifest =
        !isResourceBrowserView &&
        (appDetails.appType === AppType.EXTERNAL_HELM_CHART ||
            (window._env_.FEATURE_CONFIG_DRIFT_ENABLE &&
                appDetails.appType === AppType.DEVTRON_APP &&
                isFELibAvailable)) &&
        !(currentResource as unknown as Node)?.parentRefs?.length

    const isResourceMissing =
        appDetails.appType === AppType.EXTERNAL_HELM_CHART &&
        (currentResource as unknown as Node)?.health?.status === 'Missing'

    const [containers, setContainers] = useState<Options[]>(
        (isResourceBrowserView ? selectedResource?.containers ?? [] : getContainersData(podMetaData)) as Options[],
    )
    const [startTerminal, setStartTerminal] = useState<boolean>(false)

    const selectedContainerValue = isResourceBrowserView ? selectedResource?.name : podMetaData?.name
    const _selectedContainer = selectedContainer.get(selectedContainerValue) || containers?.[0]?.name || ''
    const [selectedContainerName, setSelectedContainerName] = useState<OptionType>({
        label: _selectedContainer,
        value: _selectedContainer,
    })
    const [hideDeleteButton, setHideDeleteButton] = useState(false)
    const [manifestFormConfigurationType, setManifestFormConfigurationType] = useState<ConfigurationType>(
        ConfigurationType.YAML,
    )
    const [manifestErrors, setManifestErrors] = useState<Parameters<FormProps['onError']>[0]>([])
    const [unableToParseManifest, setUnableToParseManifest] = useState<boolean>(false)

    // States uplifted from Manifest Component
    const manifestViewRef = useRef<ManifestViewRefType>({
        data: {
            error: false,
            secretViewAccess: false,
            desiredManifest: '',
            manifest: '',
            activeManifestEditorData: '',
            modifiedManifest: '',
            normalizedLiveManifest: '',
            guiSchema: {},
            lockedKeys: null,
        },
        id: '',
    })

    const manifestGUIFormRef: FormProps['ref'] = useRef(null)

    useEffect(() => setManagedFields((prev) => prev && selectedTabName === NodeDetailTab.MANIFEST), [selectedTabName])

    useEffect(() => {
        if (location.pathname.endsWith('/terminal') && nodeType === Nodes.Pod.toLowerCase()) {
            setStartTerminal(true)
        }
    }, [location])

    useEffect(() => {
        if (nodeType) {
            const _tabs = getNodeDetailTabs(nodeType as NodeType, true)
            setTabs(_tabs)
        }
    }, [nodeType])

    const getContainersFromManifest = async () => {
        try {
            const nullCaseName = isResourceBrowserView && nodeType === 'pod' ? resourceName : ''
            const { result } = (await getManifestResource(appDetails, resourceName, nodeType, isResourceBrowserView, {
                ...selectedResource,
                name: selectedResource.name ? selectedResource.name : nullCaseName,
                namespace: selectedResource.namespace ? selectedResource.namespace : params.namespace,
            })) as any
            const _resourceContainers = []
            if (result?.manifestResponse?.manifest?.spec) {
                if (Array.isArray(result.manifestResponse.manifest.spec.containers)) {
                    _resourceContainers.push(
                        ...result.manifestResponse.manifest.spec.containers.map((_container) => ({
                            name: _container.name,
                            isInitContainer: false,
                            isEphemeralContainer: false,
                        })),
                    )
                }

                if (Array.isArray(result.manifestResponse.manifest.spec.initContainers)) {
                    _resourceContainers.push(
                        ...result.manifestResponse.manifest.spec.initContainers.map((_container) => ({
                            name: _container.name,
                            isInitContainer: true,
                            isEphemeralContainer: false,
                        })),
                    )
                }
            }

            if (result?.manifestResponse?.ephemeralContainers) {
                _resourceContainers.push(
                    ...result.manifestResponse.ephemeralContainers.map((_container) => ({
                        name: _container.name,
                        isInitContainer: false,
                        isEphemeralContainer: true,
                        isExternal: _container.isExternal,
                    })),
                )
            }

            setResourceContainers(_resourceContainers)
            if (isResourceBrowserView) {
                setContainers(_resourceContainers ?? [])
            }
            // Clear out error on node change
            if (isResourceDeleted) {
                setResourceDeleted(false)
            }
        } catch (err) {
            // when resource is deleted
            if (Array.isArray(err.errors) && err.errors.some((_err) => _err.code === '404')) {
                setResourceDeleted(true)
                setHideDeleteButton(true)
                // when user is not authorized to view resource
            } else if (err.code === 403) {
                setHideDeleteButton(true)
                showError(err)
            } else {
                showError(err)

                // Clear out error on node change
                if (isResourceDeleted) {
                    setResourceDeleted(false)
                }
            }
        } finally {
            setFetchingResource(false)
        }
    }

    useEffect(() => {
        if (
            isResourceBrowserView &&
            !loadingResources &&
            selectedResource &&
            resourceName &&
            nodeType === Nodes.Pod.toLowerCase()
        ) {
            getContainersFromManifest().catch(noop)
        }
    }, [loadingResources, resourceName, params.namespace])

    const handleManifestGUIError: ManifestActionPropsType['handleManifestGUIErrors'] = (errors = []) => {
        setManifestErrors(errors)
    }

    const handleSelectedTab = (_tabName: string, _url: string) => {
        setSelectedTabName(_tabName)
        updateTabUrl({
            url: _url,
        })
    }

    const isDeleted =
        (isResourceBrowserView && isResourceDeleted) ||
        (!isResourceBrowserView &&
            !(
                appDetails.resourceTree.nodes?.findIndex(
                    (node) => node.name === params.podName && node.kind.toLowerCase() === nodeType,
                ) >= 0
            ))

    const doesManifestGUIContainsError = manifestErrors.length > 0

    // Assign extracted containers to selected resource before passing further
    if (selectedResource) {
        selectedResource.containers = resourceContainers
    }

    const handleChanges = (): void => {
        setHideManagedFields(!hideManagedFields)
    }

    const onClickShowLaunchEphemeral = (): void => {
        setShowEphemeralContainerDrawer(!showEphemeralContainerDrawer)
        if (showEphemeralContainerDrawer) {
            setEphemeralContainerType(EDITOR_VIEW.BASIC)
        }
    }

    const switchSelectedContainer = (containerName: string) => {
        setSelectedContainerName({ label: containerName, value: containerName })
        setSelectedContainer(selectedContainer.set(selectedContainerValue, containerName))
    }

    const toggleDeleteDialog = () => {
        setShowDeleteDialog((prevState) => !prevState)
    }

    const getComponentKeyFromParams = () => Object.values(params).join('/')

    const handleManifestApplyChanges = () => {
        const isFormValid = !manifestGUIFormRef.current?.validateForm || manifestGUIFormRef.current.validateForm()

        if (!isFormValid) {
            ToastManager.showToast({
                variant: ToastVariantType.error,
                description: 'Validation failed for some input fields, please rectify and apply changes again.',
            })

            return
        }

        setManifestCodeEditorMode(ManifestCodeEditorMode.APPLY_CHANGES)
    }

    const handleManifestEdit = () => {
        if (manifestFormConfigurationType === ConfigurationType.YAML) {
            handleStickDynamicTabsToTop?.()
        }
        setManifestCodeEditorMode(ManifestCodeEditorMode.EDIT)
    }

    const handleManifestReview = () => {
        setManifestFormConfigurationType(ConfigurationType.YAML)
        setManifestCodeEditorMode(ManifestCodeEditorMode.REVIEW)
    }

    const onRestartWorkloadModalClose = () => {
        setShowRestartModal(false)
    }

    const handleManifestCompareWithDesired = () => setShowManifestCompareView(true)

    const renderPodTerminal = (): JSX.Element => {
        if (!startTerminal) {
            return null
        }
        return (
            <TerminalComponent
                key={getComponentKeyFromParams()}
                showTerminal={location.pathname.endsWith('/terminal')}
                selectedTab={handleSelectedTab}
                isDeleted={isDeleted}
                isResourceBrowserView={isResourceBrowserView}
                selectedResource={selectedResource}
                selectedContainer={selectedContainer}
                setSelectedContainer={setSelectedContainer}
                containers={containers}
                setContainers={setContainers}
                selectedContainerName={selectedContainerName}
                setSelectedContainerName={setSelectedContainerName}
                switchSelectedContainer={switchSelectedContainer}
            />
        )
    }

    const handleToggleManifestConfigurationMode: SegmentedControlProps['onChange'] = (selectedSegment) => {
        setManifestFormConfigurationType(selectedSegment.value as ConfigurationType)
    }

    const handleSwitchToYAMLMode = () => {
        setManifestFormConfigurationType(ConfigurationType.YAML)
    }

    const handleUpdateUnableToParseManifest: ManifestActionPropsType['handleUpdateUnableToParseManifest'] = (
        value: boolean,
    ) => {
        setUnableToParseManifest(value)
    }

    const handleManifestCancel = () => {
        handleManifestGUIError([])
        handleUpdateUnableToParseManifest(false)
        setManifestCodeEditorMode(ManifestCodeEditorMode.CANCEL)
    }

    const isManifestEditable =
        isExternalApp ||
        isResourceBrowserView ||
        (appDetails.deploymentAppType === DeploymentAppTypes.ARGO && appDetails.deploymentAppDeleteRequest)

    const renderManifestTabHeader = () => (
        <>
            {isManifestEditable && manifestCodeEditorMode && !showManifestCompareView && !isResourceMissing && (
                <>
                    <div className="ml-12 mr-12 tab-cell-border" />
                    {manifestCodeEditorMode === ManifestCodeEditorMode.EDIT && (
                        <div className="flex dc__gap-12">
                            {ToggleManifestConfigurationMode && isManifestEditable && (
                                <ToggleManifestConfigurationMode
                                    mode={manifestFormConfigurationType}
                                    handleToggle={handleToggleManifestConfigurationMode}
                                    isDisabled={unableToParseManifest || doesManifestGUIContainsError}
                                />
                            )}

                            <button
                                type="button"
                                className={`dc__unset-button-styles cb-5 fs-12 lh-1-5 fw-6 flex dc__gap-4 ${doesManifestGUIContainsError ? 'dc__disabled' : ''}`}
                                onClick={handleManifestReview}
                                disabled={doesManifestGUIContainsError}
                            >
                                <span>Review and save changes</span>
                            </button>
                            <button
                                type="button"
                                className="dc__unset-button-styles fs-12 lh-1-5 fw-6 flex cn-6"
                                onClick={handleManifestCancel}
                            >
                                Cancel
                            </button>
                        </div>
                    )}
                    {manifestCodeEditorMode === ManifestCodeEditorMode.REVIEW && (
                        <div className="flex dc__gap-12">
                            <button
                                type="button"
                                className={`dc__unset-button-styles cb-5 fs-12 lh-1-5 fw-6 flex dc__gap-4 ${doesManifestGUIContainsError ? 'dc__disabled' : ''}`}
                                onClick={handleManifestApplyChanges}
                                disabled={doesManifestGUIContainsError}
                            >
                                <ICCheck className="icon-dim-16 scb-5" />
                                <span>Apply changes</span>
                            </button>
                            <button
                                type="button"
                                className="dc__unset-button-styles fs-12 lh-1-5 fw-6 flex cn-6"
                                onClick={handleManifestCancel}
                            >
                                Cancel
                            </button>
                        </div>
                    )}
                    {manifestCodeEditorMode !== ManifestCodeEditorMode.EDIT &&
                        manifestCodeEditorMode !== ManifestCodeEditorMode.REVIEW && (
                            <button
                                type="button"
                                className="dc__unset-button-styles cb-5 fs-12 lh-1-5 fw-6 flex dc__gap-4"
                                onClick={handleManifestEdit}
                            >
                                <ICPencil className="icon-dim-16 scb-5" />
                                <span>Edit live manifest</span>
                            </button>
                        )}
                </>
            )}
            {manifestCodeEditorMode === ManifestCodeEditorMode.READ &&
                !showManifestCompareView &&
                (showDesiredAndCompareManifest || isResourceMissing) && (
                    <>
                        <div className="ml-12 mr-12 tab-cell-border" />
                        <button
                            type="button"
                            className="dc__unset-button-styles cb-5 fs-12 lh-1-5 fw-6 flex dc__gap-4"
                            onClick={handleManifestCompareWithDesired}
                        >
                            <ICArrowsLeftRight className="icon-dim-16 scb-5" />
                            <span>Compare with desired</span>
                        </button>
                    </>
                )}
        </>
    )

    const TAB_GROUP_CONFIG: TabProps[] = tabs?.map((tab: string, idx: number) => ({
        id: `${idx}resourceTreeTab`,
        label: capitalizeFirstLetter(tab),
        tabType: 'navLink',
        props: {
            to: `./${tab.toLowerCase()}${location.search}`,
            'data-testid': `${tab.toLowerCase()}-nav-link`,
        },
    }))

    const onRestartWorkloadButtonClick = () => {
        setShowRestartModal(true)
    }

    const showPortForward =
        !!PortForwardModal &&
        !!window._env_.FEATURE_RB_PORT_FORWARD_ENABLE &&
        nodeType?.toLowerCase() === Nodes.Service.toLowerCase()

    const openPortForwardModal = () => {
        setShowPortForwardModal(true)
    }

    const closePortForwardModal = () => {
        setShowPortForwardModal(false)
    }

    return (
        <>
            <div className="w-100 pr-20 pl-20 bg__primary flex border__secondary--bottom dc__content-space h-32">
                <div className="flex left">
                    <TabGroup tabs={TAB_GROUP_CONFIG} size={ComponentSizeType.medium} />
                    {selectedTabName === NodeDetailTab.TERMINAL && (
                        <>
                            <div className="ml-12 mr-5 tab-cell-border" />
                            <div className="cursor cb-5 fw-6 flex" onClick={onClickShowLaunchEphemeral}>
                                <EphemeralIcon className="mr-4 icon-dim-16 scb-5" />
                                Launch Ephemeral Container
                            </div>
                        </>
                    )}
                    {isManagedFields && (
                        <>
                            <div className="ml-12 mr-5 tab-cell-border" />
                            <div className="pt-6 pb-6 pl-8 pr-8 top">
                                <Checkbox
                                    rootClassName="mb-0-imp h-20"
                                    isChecked={hideManagedFields}
                                    value={CHECKBOX_VALUE.CHECKED}
                                    onChange={handleChanges}
                                >
                                    <span className="mr-5 cn-9 fs-12" data-testid="hide-managed-fields">
                                        Hide Managed Fields
                                    </span>
                                </Checkbox>
                            </div>
                        </>
                    )}
                    {selectedTabName === NodeDetailTab.MANIFEST && renderManifestTabHeader()}
                    {RBRestartWorkloadModal &&
                        window._env_.FEATURE_BULK_RESTART_WORKLOADS_FROM_RB.includes(nodeType.toLowerCase()) && (
                            <>
                                <div className="ml-12 mr-12 tab-cell-border" />
                                <Button
                                    dataTestId="restart-workload-button"
                                    variant={ButtonVariantType.text}
                                    size={ComponentSizeType.small}
                                    startIcon={<Icon name="ic-arrows-clockwise" color={null} />}
                                    onClick={onRestartWorkloadButtonClick}
                                    text="Restart"
                                />
                            </>
                        )}
                </div>
                {isResourceBrowserView &&
                    !hideDeleteButton && ( // hide actions if resource is deleted or user is not authorized
                        <div className="flex dc__gap-16 ml-16">
                            {showPortForward && (
                                <Button
                                    dataTestId="port-forward-button"
                                    variant={ButtonVariantType.text}
                                    size={ComponentSizeType.small}
                                    startIcon={<Icon name="ic-arrow-square-out" color={null} />}
                                    onClick={openPortForwardModal}
                                    text="Port forward"
                                />
                            )}
                            <span className="flex left fw-6 cr-5 fs-12 cursor" onClick={toggleDeleteDialog}>
                                <DeleteIcon className="icon-dim-16 mr-5 scr-5" />
                                {CLUSTER_NODE_ACTIONS_LABELS.delete}
                            </span>
                        </div>
                    )}
            </div>
            {renderPodTerminal()}

            {fetchingResource || (isResourceBrowserView && (loadingResources || !selectedResource)) ? (
                <MessageUI msg="" icon={MsgUIType.LOADING} size={24} />
            ) : (
                <Routes>
                    <Route
                        path={NodeDetailTab.MANIFEST}
                        element={
                            <ManifestComponent
                                key={getComponentKeyFromParams()}
                                selectedTab={handleSelectedTab}
                                isDeleted={isDeleted}
                                toggleManagedFields={toggleManagedFields}
                                hideManagedFields={hideManagedFields}
                                selectedResource={selectedResource}
                                manifestViewRef={manifestViewRef}
                                getComponentKey={getComponentKeyFromParams}
                                showManifestCompareView={showManifestCompareView}
                                setShowManifestCompareView={setShowManifestCompareView}
                                manifestCodeEditorMode={manifestCodeEditorMode}
                                setManifestCodeEditorMode={setManifestCodeEditorMode}
                                handleSwitchToYAMLMode={handleSwitchToYAMLMode}
                                manifestFormConfigurationType={manifestFormConfigurationType}
                                handleUpdateUnableToParseManifest={handleUpdateUnableToParseManifest}
                                handleManifestGUIErrors={handleManifestGUIError}
                                manifestGUIFormRef={manifestGUIFormRef}
                                isManifestEditable={isManifestEditable}
                                {...(isResourceBrowserView
                                    ? { isResourceBrowserView: true }
                                    : {
                                          isResourceBrowserView: false,
                                          isDynamicTabsStuck,
                                          handleStickDynamicTabsToTop,
                                      })}
                            />
                        }
                    />
                    <Route
                        path={NodeDetailTab.EVENTS}
                        element={
                            <EventsComponent
                                key={getComponentKeyFromParams()}
                                selectedTab={handleSelectedTab}
                                isDeleted={isDeleted}
                                isResourceBrowserView={isResourceBrowserView}
                                selectedResource={selectedResource}
                                clusterId={isResourceBrowserView ? +params.clusterId : appDetails.clusterId}
                                aiWidgetEventDetails={getAIAnalyticsEvents(
                                    isResourceBrowserView ? 'AI_RB_EVENT' : 'EVENT',
                                    isResourceBrowserView ? null : appDetails.appType,
                                )}
                                shouldScroll={isResourceBrowserView || isDynamicTabsStuck}
                            />
                        }
                    />
                    <Route
                        path={NodeDetailTab.LOGS}
                        element={
                            <div className="flex-grow-1 flexbox-col">
                                <LogsComponent
                                    key={getComponentKeyFromParams()}
                                    selectedTab={handleSelectedTab}
                                    isDeleted={isDeleted}
                                    logSearchTerms={logSearchTerms}
                                    setLogSearchTerms={setLogSearchTerms}
                                    isResourceBrowserView={isResourceBrowserView}
                                    selectedResource={selectedResource}
                                    ephemeralContainerType={ephemeralContainerType}
                                    targetContainerOption={targetContainerOption}
                                    imageListOption={imageListOption}
                                    isExternalApp={isExternalApp}
                                />
                            </div>
                        }
                    />
                    {!location.pathname.endsWith('/terminal') && (
                        <Route path="*" element={<Navigate to={`${NodeDetailTab.MANIFEST.toLowerCase()}`} />} />
                    )}
                </Routes>
            )}
            {showEphemeralContainerDrawer && (
                <EphemeralContainerDrawer
                    setShowEphemeralContainerDrawer={setShowEphemeralContainerDrawer}
                    onClickShowLaunchEphemeral={onClickShowLaunchEphemeral}
                    params={params as ParamsType}
                    setResourceContainers={setResourceContainers}
                    setEphemeralContainerType={setEphemeralContainerType}
                    ephemeralContainerType={ephemeralContainerType}
                    setImageListOption={setImageListOption}
                    imageListOption={imageListOption}
                    setTargetContainerOption={setTargetContainerOption}
                    targetContainerOption={targetContainerOption}
                    isResourceBrowserView={isResourceBrowserView}
                    containers={containers}
                    setContainers={setContainers}
                    switchSelectedContainer={switchSelectedContainer}
                    selectedNamespaceByClickingPod={selectedResource?.namespace}
                    // getContainersFromManifest can only be used from resource browser
                    {...(isResourceBrowserView
                        ? {
                              handleSuccess: getContainersFromManifest,
                          }
                        : {})}
                />
            )}
            {isResourceBrowserView && showDeleteDialog && (
                <DeleteResourcePopup
                    clusterId={`${selectedResource.clusterId}`}
                    resourceData={selectedResource}
                    selectedResource={{
                        gvk: {
                            Group: selectedResource.group,
                            Version: selectedResource.version,
                            Kind: selectedResource.kind as NodeType,
                        },
                        namespaced: false,
                    }}
                    getResourceListData={getContainersFromManifest}
                    toggleDeleteDialog={toggleDeleteDialog}
                    removeTabByIdentifier={removeTabByIdentifier}
                    handleClearBulkSelection={noop}
                />
            )}
            {isResourceBrowserView && showPortForward && showPortForwardModal && (
                <PortForwardModal
                    resource={selectedResource}
                    getManifestResource={getManifestResource}
                    onClose={closePortForwardModal}
                />
            )}
            {RBRestartWorkloadModal && showRestartModal && (
                <RBRestartWorkloadModal
                    resource={selectedResource}
                    getManifestResource={getManifestResource}
                    updateManifestResourceHelmApps={updateManifestResourceHelmApps}
                    onClose={onRestartWorkloadModalClose}
                />
            )}
        </>
    )
}

export default React.memo(NodeDetailComponent)
