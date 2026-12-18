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

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import ReactGA from 'react-ga4'
import { generatePath, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import { MultiValue } from 'react-select'

import {
    BASE_ROUTES,
    BreadCrumb,
    DeleteConfirmationModal,
    DOCUMENTATION,
    ErrorScreenManager,
    GenericEmptyState,
    GenericFilterEmptyState,
    getApplicationManagementBreadcrumb,
    ModuleNameMap,
    OptionType,
    PageHeader,
    Progressing,
    showError,
    stopPropagation,
    stringComparatorBySortOrder,
    TabGroup,
    TabProps,
    ToastManager,
    ToastVariantType,
    useAsync,
    useBreadcrumb,
    useMainContext,
    useQuery,
    ROUTER_URLS,
} from '@devtron-labs/devtron-fe-common-lib'

import ICSlidersVertical from '@Icons/ic-sliders-vertical.svg?react'
import AppDetail from '@Components/app/details/appDetails/AppDetails'
import { getAppFilters } from '@Services/service'
import { ClusterEnvTeams } from '@Services/service.types'

import EmptyFolder from '../../assets/img/empty-folder.webp'
import { CONTEXT_NOT_AVAILABLE_ERROR, DeleteComponentsName } from '../../config/constantMessaging'
import { EditDescRequest } from '../app/types'
import {
    ErrorBoundary,
    getAndSetAppGroupFilters,
    getAppGroupAppFiltersFromLocalStorage,
    setAppGroupAppFiltersInLocalStorage,
    setAppGroupFilterInLocalStorage,
    sortOptionsByLabel,
    useAppContext,
} from '../common'
import { getModuleInfo } from '../v2/devtronStackManager/DevtronStackManager.service'
import { ModuleStatus } from '../v2/devtronStackManager/DevtronStackManager.type'
import EnvCDDetails from './Details/EnvCDDetails/EnvCDDetails'
import EnvCIDetails from './Details/EnvCIDetails/EnvCIDetails'
import EnvConfig from './Details/EnvironmentConfig/EnvConfig'
import EnvironmentOverview from './Details/EnvironmentOverview/EnvironmentOverview'
import EnvTriggerView from './Details/TriggerView/EnvTriggerView'
import {
    appGroupPermission,
    deleteEnvGroup,
    editDescription,
    getAppGroupList,
    getEnvAppList,
    getEnvGroupList,
    getFilteredAppGroupList,
} from './AppGroup.service'
import {
    AppGroupAdminType,
    AppGroupAppFilterContextType,
    AppGroupListType,
    CheckPermissionType,
    CreateGroupAppListType,
    EnvHeaderType,
    FilterParentType,
    GroupOptionType,
} from './AppGroup.types'
import {
    AppGroupAppFilters,
    AppGroupFilterChips,
    AppGroupFilters,
    ChooseAppsBy,
    CreateAppGroupFilterModeConfig,
    EMPTY_APP_GROUP_APP_FILTERS,
    getAppFiltersFromCriteria,
    getFilterCriteriaDTO,
    getHasAppGroupAppFilters,
    ProjectOptionsConfig,
} from './AppGroupFilters'
import { EMPTY_LIST_MESSAGING, ENV_APP_GROUP_GA_EVENTS, NO_ACCESS_TOAST_MESSAGE } from './Constants'
import CreateAppGroup from './CreateAppGroup'
import { EnvSelector } from './EnvSelector'

import '../app/details/app.scss'

export const AppGroupAppFilterContext = React.createContext<AppGroupAppFilterContextType>(null)

export function useAppGroupAppFilterContext() {
    const context = React.useContext(AppGroupAppFilterContext)
    if (!context) {
        throw new Error(CONTEXT_NOT_AVAILABLE_ERROR)
    }
    return context
}

function AppGroupDetails({ isSuperAdmin }: AppGroupAdminType) {
    const { setIntelligenceConfig } = useMainContext()
    const { envId } = useParams<{ envId: string }>()
    const [envName, setEnvName] = useState<string>('')
    const [showEmpty, setShowEmpty] = useState<boolean>(false)
    const [appListLoading, setAppListLoading] = useState<boolean>(false)
    const [loading, envList] = useAsync(getEnvAppList, [])
    const [appListOptions, setAppListOptions] = useState<OptionType[]>([])
    const [selectedAppList, setSelectedAppList] = useState<MultiValue<OptionType>>([])
    const [appGroupListData, setAppGroupListData] = useState<AppGroupListType>()
    const [groupFilterOptions, setGroupFilterOptions] = useState<GroupOptionType[]>([])
    const [selectedGroupFilter, setSelectedGroupFilter] = useState<MultiValue<GroupOptionType>>([])
    const [showCreateGroup, setShowCreateGroup] = useState<boolean>(false)
    const [showDeleteGroup, setShowDeleteGroup] = useState<boolean>(false)
    const [clickedGroup, setClickedGroup] = useState<GroupOptionType>(null)
    const [allAppsList, setAllAppsList] = useState<CreateGroupAppListType[]>([])
    const [isVirtualEnv, setIsVirtualEnv] = useState<boolean>(false)
    const [isPopupBox, setIsPopupBox] = useState(false)
    const [mapUnauthorizedApp, setMapUnauthorizedApp] = useState<Map<string, boolean>>(new Map())
    const [description, setDescription] = useState<string>(
        appGroupListData?.description ? appGroupListData?.description : '',
    )
    const [initLoading, setInitLoading] = useState<boolean>(false)
    // App Status, Project and Tags; kept per environment
    const [appFilters, setAppFilters] = useState<AppGroupAppFilters>(
        () => getAppGroupAppFiltersFromLocalStorage(envId) ?? EMPTY_APP_GROUP_APP_FILTERS,
    )
    // Apps opened through a link to App Details that the current choice hides; shown for this visit only
    const [visitAppList, setVisitAppList] = useState<MultiValue<OptionType>>([])
    const [createGroupFilterMode, setCreateGroupFilterMode] =
        useState<Pick<CreateAppGroupFilterModeConfig, 'defaultChooseAppsBy' | 'initialAppFilters'>>(null)

    const filterParentType = FilterParentType.env
    const selectedGroup = selectedGroupFilter[0] ?? null
    const hasAppFilters = getHasAppGroupAppFilters(appFilters)
    const filterCriteria = useMemo(() => getFilterCriteriaDTO(appFilters), [appFilters])

    const {
        data: matchingAppIds,
        isFetching: isMatchingAppsLoading,
        error: matchingAppsError,
        refetch: refetchMatchingApps,
    } = useQuery<AppGroupListType, number[]>({
        queryKey: ['app-group-matching-apps', envId, filterCriteria],
        queryFn: ({ signal }) => getFilteredAppGroupList(+envId, filterCriteria, signal),
        select: ({ result }) => (result?.apps ?? []).map(({ appId }) => appId),
        enabled: hasAppFilters && !showEmpty,
    })

    const {
        data: teams,
        isFetching: isProjectListLoading,
        error: projectListError,
        refetch: refetchProjectList,
    } = useQuery<ClusterEnvTeams, ClusterEnvTeams['teams']>({
        queryKey: ['app-group-project-list'],
        queryFn: getAppFilters,
        select: ({ result }) => result?.teams ?? [],
    })

    const { data: isArgoInstalled = false } = useQuery<
        Awaited<ReturnType<typeof getModuleInfo>>,
        boolean,
        string[],
        false
    >({
        queryKey: ['module-info', ModuleNameMap.ARGO_CD],
        queryFn: () => getModuleInfo(ModuleNameMap.ARGO_CD),
        select: (response) => response?.result?.status === ModuleStatus.INSTALLED,
    })

    const projectConfig = useMemo<ProjectOptionsConfig>(
        () => ({
            projectOptions: (teams ?? [])
                .map(({ id, name }) => ({ label: name, value: String(id) }))
                .sort((a, b) => stringComparatorBySortOrder(a.label, b.label)),
            projectNameMap: Object.fromEntries((teams ?? []).map(({ id, name }) => [String(id), name])),
            isLoading: isProjectListLoading,
            error: projectListError,
            reload: refetchProjectList,
        }),
        [teams, isProjectListLoading, projectListError],
    )

    const envAppIdSet = useMemo(() => new Set(appListOptions.map(({ value }) => +value)), [appListOptions])
    // null when App Status, Project and Tags are not applied
    const matchingAppIdSet = useMemo(
        () => (hasAppFilters && matchingAppIds ? new Set(matchingAppIds) : null),
        [hasAppFilters, matchingAppIds],
    )

    // Apps shown on every tab: the saved filter or picked apps, narrowed by App Status, Project and Tags.
    // null means every app in the environment.
    const filteredAppIds = useMemo<number[] | null>(() => {
        const chosenAppIds = selectedAppList.length || selectedGroup ? selectedAppList.map(({ value }) => +value) : null
        if (!chosenAppIds && !matchingAppIdSet) {
            return null
        }
        return (chosenAppIds ?? [...envAppIdSet]).filter((appId) => !matchingAppIdSet || matchingAppIdSet.has(appId))
    }, [selectedAppList, selectedGroup, matchingAppIdSet, envAppIdSet])

    const shownAppIds = useMemo<number[] | null>(() => {
        if (!filteredAppIds) {
            return null
        }
        const visitAppIds = visitAppList.map(({ value }) => +value).filter((appId) => !filteredAppIds.includes(appId))
        return [...filteredAppIds, ...visitAppIds]
    }, [filteredAppIds, visitAppList])

    const isAnyFilterApplied = !!(selectedGroup || selectedAppList.length || hasAppFilters)

    useEffect(() => {
        if (envList?.result) {
            const environment = envList.result.envList?.find((env) => env.id === +envId)
            setIsVirtualEnv(environment?.isVirtualEnvironment)
            setEnvName(environment?.environment_name)
            setShowEmpty(!environment?.appCount)
        }
    }, [envList, envId])

    useEffect(() => {
        if (envId && !showEmpty) {
            setInitLoading(true)

            Promise.all([getSavedFilterData(), getAppListData()])
                .then((response) => {
                    const groupFilterOptionsList = response[0]
                    const appListOptionsList = response[1]

                    getAndSetAppGroupFilters({
                        filterParentType,
                        appListOptions: appListOptionsList,
                        groupFilterOptions: groupFilterOptionsList,
                        resourceId: envId,
                        setSelectedAppList,
                        setSelectedGroupFilter,
                    })
                })
                .finally(() => {
                    setInitLoading(false)
                })
        }
        return () => {
            setSelectedAppList([])
            setSelectedGroupFilter([])
            setAppListOptions([])
            setAppGroupListData(null)
            setDescription('')
            setIntelligenceConfig(null)
        }
    }, [envId])

    // Reloads the saved filters. Given the id of a saved filter just saved or updated, it also applies it.
    // Otherwise what is applied stays, unless the applied saved filter is no longer listed.
    const getSavedFilterData = async (groupId?: number): Promise<GroupOptionType[]> => {
        setAppListLoading(true)
        const { result } = await getEnvGroupList(+envId)

        const _groupFilterOption = []
        if (result) {
            let _selectedGroup
            for (const group of result) {
                const processedGroupData: GroupOptionType = {
                    value: group.id ? group.id.toString() : group.name,
                    label: group.name,
                    appIds: group.appIds ?? [],
                    description: group.description,
                    filterCriteria: group.filterCriteria,
                }
                _groupFilterOption.push(processedGroupData)
                if (groupId && groupId === group.id) {
                    _selectedGroup = processedGroupData
                }
            }
            if (_selectedGroup) {
                const selectedAppsMap: Record<string, boolean> = {}
                const groupAppIds = _selectedGroup?.appIds || []
                for (const appId of groupAppIds) {
                    selectedAppsMap[appId] = true
                }
                const filteredAppList = appListOptions.filter((app) => selectedAppsMap[app.value])
                setSelectedAppList(filteredAppList)
                setSelectedGroupFilter([_selectedGroup])
                setAppGroupFilterInLocalStorage({
                    filterParentType,
                    resourceId: envId,
                    resourceList: filteredAppList,
                    groupList: [_selectedGroup],
                })
            } else if (selectedGroup && !_groupFilterOption.some(({ value }) => value === selectedGroup.value)) {
                updateSelection([], null)
            }
            _groupFilterOption.sort(sortOptionsByLabel)
            setGroupFilterOptions(_groupFilterOption)
        }
        setAppListLoading(false)
        return _groupFilterOption
    }

    const handleSaveDescription = async (value: string) => {
        const payload: EditDescRequest = {
            id: appGroupListData.environmentId,
            environment_name: appGroupListData.environmentName,
            cluster_id: appGroupListData.clusterId,
            namespace: appGroupListData.namespace,
            active: true,
            default: !(appGroupListData.environmentType === 'Non-Production'),
            description: value?.trim(),
        }
        try {
            await editDescription(payload)
            ToastManager.showToast({
                variant: ToastVariantType.success,
                description: 'Successfully saved',
            })
            setDescription(value?.trim())
        } catch (err) {
            showError(err)
            throw err
        }
    }

    const getAppListData = async (): Promise<OptionType[]> => {
        setSelectedAppList([])
        setAppListLoading(true)
        // The list comes from the GET, as before: with FETCH_HELM_PIPELINE_APP_STATUS on, only the GET has the
        // live status of apps deployed by Helm. The POST only adds each app's project, which the GET leaves empty.
        const [{ result }, projectResponse] = await Promise.all([
            getAppGroupList(+envId),
            getFilteredAppGroupList(+envId, {}).catch(() => null),
        ])
        const teamIdByAppId = new Map<number, number>()
        projectResponse?.result?.apps?.forEach(({ appId, teamId }) => teamIdByAppId.set(appId, teamId))
        const apps = result.apps?.map((app) => ({ ...app, teamId: teamIdByAppId.get(app.appId) ?? app.teamId }))
        setAppGroupListData({ ...result, apps: apps ?? result.apps })
        setDescription(result.description)
        const _appListOptions = result.apps?.length
            ? result.apps
                  .map(
                      (app): OptionType => ({
                          value: `${app.appId}`,
                          label: app.appName,
                      }),
                  )
                  .sort(sortOptionsByLabel)
            : []

        setAppListOptions(_appListOptions)
        if (selectedGroupFilter.length) {
            setSelectedAppList(_appListOptions.filter((app) => selectedGroupFilter[0].appIds.includes(+app.value)))
        }
        setAppListLoading(false)
        return _appListOptions
    }

    const handleToast = (action: string) =>
        ToastManager.showToast({
            variant: ToastVariantType.notAuthorized,
            title: `Cannot ${action} filter`,
            description: `You can ${action} a filter with only those applications for which you have admin/manager permission.`,
        })

    async function getPermissionCheck(payload: CheckPermissionType, _edit?: boolean, _delete?: boolean): Promise<void> {
        try {
            const { result } = await appGroupPermission(envId, payload)
            if (result && !_delete) {
                setShowCreateGroup(true)
            } else if (result && _delete) {
                setIsPopupBox(true)
                setShowDeleteGroup(true)
            }
        } catch (err) {
            const _map = new Map<string, boolean>()
            if (err.code === 403) {
                let arrUnauthorized = []
                let unauthorizedCount = 0
                err.errors.map((errors) => {
                    arrUnauthorized.push([...errors.userMessage.unauthorizedApps])
                    errors.userMessage.unauthorizedApps.forEach((element) => {
                        if (!_map.get(element)) {
                            _map.set(element, true)
                        }
                        for (const idx in selectedAppList) {
                            if (element === selectedAppList[idx].label) {
                                unauthorizedCount++
                            }
                        }
                    })
                    setMapUnauthorizedApp(_map)
                })
                if (_edit && arrUnauthorized.length > 0) {
                    handleToast('edit')
                } else if (_delete && arrUnauthorized.length > 0) {
                    handleToast('delete')
                } else if (unauthorizedCount && unauthorizedCount === selectedAppList.length) {
                    setIsPopupBox(false)
                    handleToast('create')
                } else {
                    setShowCreateGroup(true)
                }
                arrUnauthorized = []
                unauthorizedCount = 0
            } else {
                setShowCreateGroup(true)
                setShowDeleteGroup(false)
                if (_delete) {
                    setIsPopupBox(true)
                }
            }
            showError(err)
        }
    }

    const openCreateGroup = (e, groupId?: string, _edit?: boolean, appFiltersToSave?: AppGroupAppFilters) => {
        stopPropagation(e)
        const _selectedGroup = groupId ? groupFilterOptions.find((group) => group.value === groupId) : undefined
        // Apps of the saved filter, for the Edit permission check
        const _allAppIds: number[] = [...(_selectedGroup?.appIds ?? [])]
        // A saved filter is either picked applications or matched filters, so the drawer opens with one side filled.
        // With apps picked, Save starts on Pick applications, as a filter-based saved filter can't keep picked apps.
        // Save selection in App Status, Project or Tags starts on Match filters, with the filters it applies.
        let isMatchFilters = hasAppFilters && !selectedAppList.length
        if (_selectedGroup) {
            isMatchFilters = !!_selectedGroup.filterCriteria
        } else if (appFiltersToSave) {
            isMatchFilters = true
        }
        // Pick applications starts with the saved apps (Edit) or the apps shown now (Save)
        let pickedAppIds: number[] = []
        if (!isMatchFilters) {
            pickedAppIds = _selectedGroup ? _allAppIds : filteredAppIds ?? []
        }
        const pickedAppIdSet = new Set(pickedAppIds)
        const _allAppList = appListOptions.map((app) => ({
            id: app.value,
            appName: app.label,
            isSelected: pickedAppIdSet.has(+app.value),
        }))
        setClickedGroup(_selectedGroup)
        setAllAppsList(_allAppList)
        let initialAppFilters = EMPTY_APP_GROUP_APP_FILTERS
        if (isMatchFilters) {
            initialAppFilters = _selectedGroup
                ? getAppFiltersFromCriteria(_selectedGroup.filterCriteria)
                : appFiltersToSave ?? appFilters
        }
        setCreateGroupFilterMode({
            defaultChooseAppsBy: isMatchFilters ? ChooseAppsBy.MATCH : ChooseAppsBy.PICK,
            initialAppFilters,
        })
        const _allAppLists: number[] = []
        for (const app of _allAppList) {
            _allAppLists.push(+app.id)
        }
        const _permissionData = {
            id: +envId,
            appIds: _allAppLists,
            envId: +envId,
        }
        if (_edit) {
            getPermissionCheck({ appIds: _allAppIds }, _edit)
        } else {
            getPermissionCheck(_permissionData)
        }
    }

    const updateSelection = (appList: MultiValue<OptionType>, group: GroupOptionType | null) => {
        const groupList = group ? [group] : []
        setSelectedAppList(appList)
        setSelectedGroupFilter(groupList)
        setVisitAppList([])
        setAppGroupFilterInLocalStorage({ filterParentType, resourceId: envId, resourceList: appList, groupList })
    }

    const saveAppFilters = (updatedAppFilters: AppGroupAppFilters) => {
        setAppFilters(updatedAppFilters)
        setVisitAppList([])
        setAppGroupAppFiltersInLocalStorage(envId, updatedAppFilters)
    }

    // What the user chose last applies: a saved filter replaces picked apps and App Status, Project and Tags,
    // and picking apps or changing those filters replaces an applied saved filter
    const handleChangeAppFilters = (updatedAppFilters: AppGroupAppFilters) => {
        if (selectedGroup) {
            updateSelection([], null)
        }
        saveAppFilters(updatedAppFilters)
    }

    const handleSelectSavedFilter = (group: GroupOptionType | null) => {
        const groupAppIds = new Set(group?.appIds ?? [])
        updateSelection(group ? appListOptions.filter(({ value }) => groupAppIds.has(+value)) : [], group)
        if (group && hasAppFilters) {
            saveAppFilters(EMPTY_APP_GROUP_APP_FILTERS)
        }
    }

    const handleSelectApps = (appList: OptionType[]) => updateSelection(appList, null)

    const handleRemoveApp = (appId: string) =>
        updateSelection(
            selectedAppList.filter(({ value }) => value !== appId),
            null,
        )

    const handleClearAllFilters = () => {
        updateSelection([], null)
        saveAppFilters(EMPTY_APP_GROUP_APP_FILTERS)
    }

    const closeCreateGroup = (e, groupId?: number) => {
        stopPropagation(e)
        setShowCreateGroup(false)
        if (groupId) {
            // The saved filter just saved or updated is applied, and replaces what was applied on the page
            if (hasAppFilters) {
                saveAppFilters(EMPTY_APP_GROUP_APP_FILTERS)
            }
            getSavedFilterData(groupId)
        }
    }

    const openDeleteGroup = (e, groupId: string) => {
        stopPropagation(e)
        const selectedGroupId = groupFilterOptions.find((group) => group.value === groupId)
        setClickedGroup(selectedGroupId)
        getPermissionCheck({ appIds: selectedGroupId.appIds }, false, true)
    }

    const onDelete = async () => {
        await deleteEnvGroup(envId, clickedGroup.value)
        // Picked apps and another applied saved filter stay; the deleted one is cleared if it was applied
        await getSavedFilterData()
    }

    const closeDeleteGroup = () => {
        setShowDeleteGroup(false)
    }

    const renderEmpty = () => (
        <GenericEmptyState
            image={EmptyFolder}
            title={isSuperAdmin ? EMPTY_LIST_MESSAGING.TITLE : EMPTY_LIST_MESSAGING.UNAUTHORIZE_TEXT}
            subTitle={isSuperAdmin ? NO_ACCESS_TOAST_MESSAGE.SUPER_ADMIN : NO_ACCESS_TOAST_MESSAGE.NON_ADMIN}
        />
    )

    const filteredAppListData = useMemo(() => {
        if (!shownAppIds) {
            return { ...appGroupListData }
        }
        const shownAppIdSet = new Set(shownAppIds)
        return {
            ...appGroupListData,
            apps: (appGroupListData?.apps ?? []).filter(({ appId }) => shownAppIdSet.has(appId)),
        }
    }, [shownAppIds, appGroupListData?.apps, appGroupListData?.description])

    const renderRoute = () => {
        if (initLoading || loading || appListLoading) {
            return <Progressing pageLoader />
        }
        if (showEmpty) {
            return <div className="flex flex-grow-1 w-100">{renderEmpty()}</div>
        }
        if (hasAppFilters && matchingAppsError) {
            return <ErrorScreenManager code={matchingAppsError.code} reload={refetchMatchingApps} />
        }
        if (hasAppFilters && isMatchingAppsLoading && !matchingAppIds) {
            return <Progressing pageLoader />
        }
        // Zero matches: no tab loads, and the page never falls back to every app
        if (shownAppIds?.length === 0) {
            return (
                <div className="flex flex-grow-1 w-100">
                    <GenericFilterEmptyState
                        handleClearFilters={handleClearAllFilters}
                        {...(selectedGroup && !selectedAppList.length
                            ? {
                                  subTitle: selectedGroup.filterCriteria
                                      ? `${selectedGroup.label} matches no apps right now`
                                      : `None of the apps in ${selectedGroup.label} are in this environment`,
                              }
                            : {})}
                    />
                </div>
            )
        }
        const _filteredAppsIds = shownAppIds ? shownAppIds.join(',') : null
        return (
            <ErrorBoundary>
                <Suspense fallback={<Progressing pageLoader />}>
                    <Routes>
                        <Route
                            path={`${BASE_ROUTES.APPLICATION_MANAGEMENT.APPLICATION_GROUP.DETAIL.OVERVIEW}/*`}
                            element={
                                <EnvironmentOverview
                                    filteredAppIds={_filteredAppsIds}
                                    appGroupListData={filteredAppListData}
                                    isVirtualEnv={isVirtualEnv}
                                    getAppListData={getAppListData}
                                    handleSaveDescription={handleSaveDescription}
                                    description={description}
                                    projectNameMap={projectConfig.projectNameMap}
                                />
                            }
                        />
                        <Route
                            path={`${BASE_ROUTES.APPLICATION_MANAGEMENT.APPLICATION_GROUP.DETAIL.APP_DETAILS}/:appId?/*`}
                            element={
                                <AppDetail
                                    detailsType="app-group"
                                    filteredResourceIds={_filteredAppsIds}
                                    resourceList={appListOptions}
                                    // A linked app hidden by the current choice is shown for this visit, without changing it
                                    setSelectedResourceList={setVisitAppList}
                                />
                            }
                        />
                        <Route
                            path={`${BASE_ROUTES.APPLICATION_MANAGEMENT.APPLICATION_GROUP.DETAIL.TRIGGER}/*`}
                            element={<EnvTriggerView filteredAppIds={_filteredAppsIds} isVirtualEnv={isVirtualEnv} />}
                        />
                        <Route
                            path={`${BASE_ROUTES.APPLICATION_MANAGEMENT.APPLICATION_GROUP.DETAIL.CI_DETAILS}/:pipelineId?/:buildId?/*`}
                            element={<EnvCIDetails filteredAppIds={_filteredAppsIds} />}
                        />
                        <Route
                            path={`${BASE_ROUTES.APPLICATION_MANAGEMENT.APPLICATION_GROUP.DETAIL.CD_DETAILS}/:appId?/:pipelineId?/:triggerId?/*`}
                            element={<EnvCDDetails filteredAppIds={_filteredAppsIds} />}
                        />
                        <Route
                            path={`${BASE_ROUTES.APPLICATION_MANAGEMENT.APPLICATION_GROUP.DETAIL.CONFIGURATIONS}/:appId?/*`}
                            element={<EnvConfig filteredAppIds={_filteredAppsIds} envName={envName} />}
                        />
                        <Route path="*" element={<Navigate to={BASE_ROUTES.APPLICATION_MANAGEMENT.APPLICATION_GROUP.DETAIL.OVERVIEW} />} />
                    </Routes>
                </Suspense>
            </ErrorBoundary>
        )
    }

    const renderFilters = () => (
        <AppGroupFilters
            appListOptions={appListOptions}
            selectedAppList={selectedAppList}
            groupFilterOptions={groupFilterOptions}
            selectedGroupFilter={selectedGroup}
            envAppIdSet={envAppIdSet}
            matchingAppIdSet={matchingAppIdSet}
            appFilters={appFilters}
            projectConfig={projectConfig}
            isArgoInstalled={isArgoInstalled}
            shownAppCount={filteredAppIds?.length ?? appListOptions.length}
            canSaveCurrentFilter={!selectedGroup && (!!selectedAppList.length || hasAppFilters)}
            onSelectSavedFilter={handleSelectSavedFilter}
            onSelectApps={handleSelectApps}
            onChangeAppFilters={handleChangeAppFilters}
            openCreateGroup={openCreateGroup}
            openDeleteGroup={openDeleteGroup}
        />
    )

    return (
        <div className="env-details-page h-100 dc__overflow-hidden flexbox-col">
            <EnvHeader
                envName={envName}
                setEnvName={setEnvName}
                setShowEmpty={setShowEmpty}
                showEmpty={showEmpty}
                renderFilters={renderFilters}
            />
            {!showEmpty && isAnyFilterApplied && (
                <div className="px-20 py-8 bg__primary dc__border-bottom">
                    <AppGroupFilterChips
                        appFilters={appFilters}
                        projectNameMap={projectConfig.projectNameMap}
                        onChangeAppFilters={handleChangeAppFilters}
                        onClearAll={handleClearAllFilters}
                        selection={{
                            selectedGroupFilter: selectedGroup,
                            selectedAppList,
                            onRemoveSavedFilter: () => handleSelectSavedFilter(null),
                            onRemoveApp: handleRemoveApp,
                        }}
                    />
                </div>
            )}
            {renderRoute()}
            {showCreateGroup && (
                <CreateAppGroup
                    unAuthorizedApps={mapUnauthorizedApp}
                    appList={allAppsList}
                    selectedAppGroup={clickedGroup}
                    closePopup={closeCreateGroup}
                    filterParentType={filterParentType}
                    filterModeConfig={{ ...createGroupFilterMode, projectConfig, isArgoInstalled }}
                />
            )}
            {showDeleteGroup && isPopupBox && (
                <DeleteConfirmationModal
                    title={clickedGroup?.label}
                    component={DeleteComponentsName.Filter}
                    onDelete={onDelete}
                    closeConfirmationModal={closeDeleteGroup}
                />
            )}
        </div>
    )
}

const AppGroupDetailsRoute = ({ isSuperAdmin }: AppGroupAdminType) => {
    const params = useParams<{ envId: string }>()

    return <AppGroupDetails isSuperAdmin={isSuperAdmin} key={`app-group-details-${params.envId}`} />
}

export default AppGroupDetailsRoute

const EnvHeader = ({ envName, setEnvName, setShowEmpty, showEmpty, renderFilters }: EnvHeaderType) => {
    const { envId } = useParams<{ envId: string }>()
    const navigate = useNavigate()
    const location = useLocation()
    const currentPathname = useRef('')
    const { setCurrentEnvironmentName } = useAppContext()

    useEffect(() => {
        currentPathname.current = location.pathname
    }, [location.pathname])

    useEffect(() => {
        setCurrentEnvironmentName(envName)
    }, [envName])

    const handleEnvChange = useCallback(
        ({ label, value, appCount }) => {
            if (+envId !== value) {
                setEnvName(label)
                setShowEmpty(!appCount)
                const currentUrl = generatePath(ROUTER_URLS.APP_GROUP_DETAILS.ROOT, { envId })
                const tab = currentPathname.current.replace(currentUrl, '').split('/')[1]
                const newUrl = generatePath(ROUTER_URLS.APP_GROUP_DETAILS.ROOT, { envId: value })
                navigate(`${newUrl}/${tab}`)
                ReactGA.event({
                    category: 'Env Selector',
                    action: 'Env Selection Changed',
                    label,
                })
            }
        },
        [location.pathname],
    )

    const { breadcrumbs } = useBreadcrumb(
        ROUTER_URLS.APP_GROUP_DETAILS.ROOT,
        {
            alias: {
                ...getApplicationManagementBreadcrumb(),
                ':envId': {
                    component: <EnvSelector onChange={handleEnvChange} envId={+envId} envName={envName} />,
                    linked: false,
                },
                'application-group': {
                    component: <span className="cb-5 fs-16 dc__capitalize">Application groups</span>,
                    linked: true,
                },
            },
        },
        [envId, envName],
    )

    const onClickTabPreventDefault = (event: React.MouseEvent<Element, MouseEvent>, className: string) => {
        const linkDisabled = (event.target as Element)?.classList.contains(className)
        if (linkDisabled) {
            event.preventDefault()
        }
    }

    const handleEventRegistration = (event: React.MouseEvent<Element, MouseEvent>, eventType?: string) => {
        switch (eventType) {
            case ENV_APP_GROUP_GA_EVENTS.OverviewClicked.action:
                ReactGA.event(ENV_APP_GROUP_GA_EVENTS.OverviewClicked)
                break
            case ENV_APP_GROUP_GA_EVENTS.BuildDeployClicked.action:
                ReactGA.event(ENV_APP_GROUP_GA_EVENTS.BuildDeployClicked)
                break
            case ENV_APP_GROUP_GA_EVENTS.ConfigurationClicked.action:
                ReactGA.event(ENV_APP_GROUP_GA_EVENTS.ConfigurationClicked)
                break
            default:
                break
        }
        onClickTabPreventDefault(event, 'active')
    }

    const renderEnvDetailsTabs = () => {
        const tabs: TabProps[] = [
            {
                id: 'overview-tab',
                label: 'Overview',
                tabType: 'navLink',
                props: {
                    to: BASE_ROUTES.APPLICATION_MANAGEMENT.APPLICATION_GROUP.DETAIL.OVERVIEW,
                    onClick: (event) => handleEventRegistration(event, ENV_APP_GROUP_GA_EVENTS.OverviewClicked.action),
                },
            },
            {
                id: 'env-app-details-tab',
                label: 'App Details',
                tabType: 'navLink',
                props: {
                    to: BASE_ROUTES.APPLICATION_MANAGEMENT.APPLICATION_GROUP.DETAIL.APP_DETAILS,
                    onClick: (event) =>
                        handleEventRegistration(event, ENV_APP_GROUP_GA_EVENTS.EnvDetailsClicked.action),
                },
            },
            {
                id: 'build-&-deploy-tab',
                label: 'Build & Deploy',
                tabType: 'navLink',
                props: {
                    to: BASE_ROUTES.APPLICATION_MANAGEMENT.APPLICATION_GROUP.DETAIL.TRIGGER,
                    onClick: (event) =>
                        handleEventRegistration(event, ENV_APP_GROUP_GA_EVENTS.BuildDeployClicked.action),
                    'data-testid': 'group-build-deploy',
                },
            },
            {
                id: 'build-history-tab',
                label: 'Build history',
                tabType: 'navLink',
                props: {
                    to: BASE_ROUTES.APPLICATION_MANAGEMENT.APPLICATION_GROUP.DETAIL.CI_DETAILS,
                    onClick: handleEventRegistration,
                    'data-testid': 'app-group-build-history',
                },
            },
            {
                id: 'deployment-history-tab',
                label: 'Deployment history',
                tabType: 'navLink',
                props: {
                    to: BASE_ROUTES.APPLICATION_MANAGEMENT.APPLICATION_GROUP.DETAIL.CD_DETAILS,
                    onClick: handleEventRegistration,
                },
            },
            {
                id: 'group-configurations-tab',
                label: 'Configurations',
                tabType: 'navLink',
                icon: ICSlidersVertical,
                props: {
                    to: BASE_ROUTES.APPLICATION_MANAGEMENT.APPLICATION_GROUP.DETAIL.CONFIGURATIONS,
                    onClick: (event) =>
                        handleEventRegistration(event, ENV_APP_GROUP_GA_EVENTS.ConfigurationClicked.action),
                    'data-testid': 'group-configuration',
                },
            },
        ]

        return <TabGroup tabs={tabs} hideTopPadding />
    }

    const renderBreadcrumbs = () => (
        <>
            <BreadCrumb breadcrumbs={breadcrumbs} path={ROUTER_URLS.APP_GROUP_DETAILS.ROOT} />
            <div className="dc__border-right ml-8 mr-8 h-16" />
            {!showEmpty && renderFilters()}
        </>
    )

    return (
        <PageHeader
            breadCrumbs={renderBreadcrumbs}
            isBreadcrumbs
            showTabs={!showEmpty}
            renderHeaderTabs={renderEnvDetailsTabs}
            docPath={DOCUMENTATION.APP_MANAGEMENT}
        />
    )
}
